package com.skilldevelopment.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.amqp.core.AcknowledgeMode;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitAdmin;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.listener.SimpleMessageListenerContainer;
import org.springframework.amqp.rabbit.listener.api.ChannelAwareMessageListener;
import tools.jackson.databind.json.JsonMapper;

@EnabledIfEnvironmentVariable(
        named = "SKILLPATH_RABBIT_LOOPBACK_QA", matches = "true")
class RabbitTransportQaTest {

    @Test
    void returnsAnUnroutableEnvelopeAndDeadLettersAMalformedEnvelope()
            throws Exception {

        String vhost = System.getenv("SKILLPATH_RABBIT_QA_VHOST");
        String user = System.getenv("SKILLPATH_RABBIT_QA_USER");
        String password = System.getenv("SKILLPATH_RABBIT_QA_PASSWORD");
        String rawPort = System.getenv("SKILLPATH_RABBIT_QA_PORT");

        if (vhost == null ||
                !vhost.matches("skillpath_qa_v[0-9a-z]+_[0-9]{8}_[0-9]{6}") ||
                user == null || !user.matches("spmq_[0-9]{8}_[0-9]{6}") ||
                password == null || password.isBlank() ||
                rawPort == null) {
            throw new IllegalStateException(
                    "Explicit isolated RabbitMQ QA configuration is required");
        }

        int port = Integer.parseInt(rawPort);

        var connection = new CachingConnectionFactory("127.0.0.1", port);
        connection.setVirtualHost(vhost);
        connection.setUsername(user);
        connection.setPassword(password);
        connection.setPublisherConfirmType(
                CachingConnectionFactory.ConfirmType.CORRELATED);
        connection.setPublisherReturns(true);

        var listener = new SimpleMessageListenerContainer(connection);

        try {
            var template = new RabbitTemplate(connection);
            template.setMandatory(true);
            var admin = new RabbitAdmin(template);

            String inbox = RabbitNotificationTopology.INAPP;
            String deadLetters = inbox + ".dlq";

            var queue = admin.getQueueInfo(inbox);
            var dlq = admin.getQueueInfo(deadLetters);

            assertThat(queue).isNotNull();
            assertThat(dlq).isNotNull();

            // Never consume pre-existing messages or compete with another worker.
            assertThat(queue.getMessageCount()).isZero();
            assertThat(queue.getConsumerCount()).isZero();

            long initial = dlq.getMessageCount();

            // Exercise the real malformed-message handler, without a DB worker.
            var consumer = new NotificationConsumers(
                    null, null, null, JsonMapper.builder().build());

            listener.setQueueNames(inbox);
            listener.setAcknowledgeMode(AcknowledgeMode.MANUAL);
            listener.setConcurrentConsumers(1);
            listener.setPrefetchCount(1);
            listener.setMessageListener(
                    (ChannelAwareMessageListener) consumer::inApp);

            listener.afterPropertiesSet();
            listener.start();

            long readyDeadline =
                    System.nanoTime() + TimeUnit.SECONDS.toNanos(10);

            while (admin.getQueueInfo(inbox).getConsumerCount() == 0
                    && System.nanoTime() < readyDeadline) {
                Thread.sleep(150);
            }

            assertThat(admin.getQueueInfo(inbox).getConsumerCount())
                    .isEqualTo(1);

            var raw = MessageBuilder
                    .withBody("qa-malformed-envelope"
                            .getBytes(StandardCharsets.UTF_8))
                    .setContentType("application/json")
                    .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                    .build();

            var unroutable = new CorrelationData(UUID.randomUUID().toString());

            template.send(RabbitNotificationTopology.EVENTS,
                    "qa.unbound", raw, unroutable);

            assertThat(unroutable.getFuture()
                    .get(5, TimeUnit.SECONDS).isAck()).isTrue();
            assertThat(unroutable.getReturned()).isNotNull();

            var routed = new CorrelationData(UUID.randomUUID().toString());

            template.send(RabbitNotificationTopology.EVENTS,
                    "inapp.qa.malformed", raw, routed);

            assertThat(routed.getFuture()
                    .get(5, TimeUnit.SECONDS).isAck()).isTrue();
            assertThat(routed.getReturned()).isNull();

            long deadline =
                    System.nanoTime() + TimeUnit.SECONDS.toNanos(8);

            while (admin.getQueueInfo(deadLetters).getMessageCount()
                    <= initial && System.nanoTime() < deadline) {
                Thread.sleep(150);
            }

            assertThat(admin.getQueueInfo(deadLetters).getMessageCount())
                    .isGreaterThan(initial);

        } finally {
            listener.stop();
            connection.destroy();
        }
    }
}
