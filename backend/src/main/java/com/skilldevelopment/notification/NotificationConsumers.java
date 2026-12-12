package com.skilldevelopment.notification;

import static com.skilldevelopment.notification.RabbitNotificationTopology.*;

import com.rabbitmq.client.Channel;
import java.io.IOException;
import java.util.UUID;
import java.util.function.Consumer;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

@Component
@ConditionalOnProperty(name = "app.messaging.enabled", havingValue = "true")
class NotificationConsumers {
    private final ChannelDeliveries deliveries;
    private final NotificationRecipients recipients;
    private final WorkflowEmail email;
    private final ObjectMapper json;

    NotificationConsumers(ChannelDeliveries deliveries, NotificationRecipients recipients, WorkflowEmail email, ObjectMapper json) {
        this.deliveries = deliveries;
        this.recipients = recipients;
        this.email = email;
        this.json = json;
    }

    @RabbitListener(queues = INAPP, autoStartup = "${app.messaging.in-app-enabled:true}")
    void inApp(Message message, Channel channel) throws IOException {
        process(message, channel, envelope -> deliveries.deliverInApp(envelope.deliveryId(), envelope.dispatchToken(), recipients));
    }

    @RabbitListener(queues = EMAIL, autoStartup = "${app.messaging.workflow-email-enabled:false}")
    void email(Message message, Channel channel) throws IOException {
        process(message, channel, envelope -> {
            var claim = deliveries.claimMail(envelope.deliveryId(), envelope.dispatchToken());
            if (claim == null) return;
            var outcome = email.send(recipients.find(claim.notificationId()));
            boolean retry = "PENDING".equals(outcome.state()) && claim.deliveryAttempts() < ChannelDeliveries.MAX_DELIVERY;
            String state = "PENDING".equals(outcome.state()) && !retry ? "FAILED" : outcome.state();
            deliveries.finish(envelope.deliveryId(), envelope.dispatchToken(), state, outcome.code(),
                    retry ? ChannelDeliveries.backoff(claim.deliveryAttempts()) : 0);
        });
    }

    private void process(Message message, Channel channel, Consumer<NotificationPublisher.Envelope> handler) throws IOException {
        long tag = message.getMessageProperties().getDeliveryTag();
        NotificationPublisher.Envelope envelope;
        try {
            envelope = json.readValue(message.getBody(), NotificationPublisher.Envelope.class);
            if (envelope == null || envelope.schemaVersion() != 1 || envelope.deliveryId() <= 0
                    || envelope.dispatchToken() == null) {
                channel.basicReject(tag, false);
                return;
            }
            UUID.fromString(envelope.dispatchToken());
        } catch (JacksonException | IllegalArgumentException invalid) {
            channel.basicReject(tag, false);
            return;
        }
        handler.accept(envelope);
        channel.basicAck(tag, false);
    }
}
