package com.skilldevelopment.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.connection.CachingConnectionFactory;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitAdmin;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

@EnabledIfEnvironmentVariable(named = "SKILLPATH_RABBIT_LOOPBACK_QA", matches = "true")
class RabbitTransportQaTest {
    @Test
    void returnsAnUnroutableEnvelopeAndDeadLettersAMalformedEnvelope() throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("SKILLPATH_RABBIT_QA_PORT", "5675"));
        var connection = new CachingConnectionFactory("127.0.0.1", port);
        connection.setVirtualHost(System.getenv().getOrDefault("SKILLPATH_RABBIT_QA_VHOST", "/"));
        connection.setUsername(System.getenv().getOrDefault("SKILLPATH_RABBIT_QA_USER", "guest"));
        connection.setPassword(System.getenv().getOrDefault("SKILLPATH_RABBIT_QA_PASSWORD", "guest"));
        connection.setPublisherConfirmType(CachingConnectionFactory.ConfirmType.CORRELATED);
        connection.setPublisherReturns(true);
        try {
            var template = new RabbitTemplate(connection);
            template.setMandatory(true);
            var admin = new RabbitAdmin(template);
            String deadLetters = RabbitNotificationTopology.INAPP + ".dlq";
            var queue = admin.getQueueInfo(deadLetters);
            assertThat(queue).isNotNull();
            long initial = queue.getMessageCount();
            var raw = MessageBuilder.withBody("qa-malformed-envelope".getBytes(StandardCharsets.UTF_8))
                    .setContentType("application/json").setDeliveryMode(MessageDeliveryMode.PERSISTENT).build();
            var unroutable = new CorrelationData(UUID.randomUUID().toString());
            template.send(RabbitNotificationTopology.EVENTS, "qa.unbound", raw, unroutable);
            assertThat(unroutable.getFuture().get(5, TimeUnit.SECONDS).isAck()).isTrue();
            assertThat(unroutable.getReturned()).isNotNull();

            var routed = new CorrelationData(UUID.randomUUID().toString());
            template.send(RabbitNotificationTopology.EVENTS, "inapp.qa.malformed", raw, routed);
            assertThat(routed.getFuture().get(5, TimeUnit.SECONDS).isAck()).isTrue();
            assertThat(routed.getReturned()).isNull();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(8);
            while (admin.getQueueInfo(deadLetters).getMessageCount() <= initial && System.nanoTime() < deadline) {
                Thread.sleep(150);
            }
            assertThat(admin.getQueueInfo(deadLetters).getMessageCount()).isGreaterThan(initial);
        } finally {
            connection.destroy();
        }
    }
}
