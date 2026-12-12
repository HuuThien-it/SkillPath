package com.skilldevelopment.notification;

import static com.skilldevelopment.notification.ChannelDeliveries.Channel.*;
import static com.skilldevelopment.notification.RabbitNotificationTopology.EVENTS;

import java.util.Locale;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
@ConditionalOnProperty(name = "app.messaging.enabled", havingValue = "true")
class NotificationPublisher {
    private static final Logger LOG = LoggerFactory.getLogger(NotificationPublisher.class);
    record Envelope(int schemaVersion, long deliveryId, String dispatchToken) {}

    private final ChannelDeliveries deliveries;
    private final NotificationDelivery legacy;
    private final RabbitTemplate rabbit;
    private final ObjectMapper json;
    private final boolean inApp;
    private final boolean email;

    NotificationPublisher(ChannelDeliveries deliveries, NotificationDelivery legacy, RabbitTemplate rabbit,
                          ObjectMapper json, @Value("${app.messaging.in-app-enabled:true}") boolean inApp,
                          @Value("${app.messaging.workflow-email-enabled:false}") boolean email) {
        this.deliveries = deliveries;
        this.legacy = legacy;
        this.rabbit = rabbit;
        this.json = json;
        this.inApp = inApp;
        this.email = email;
    }

    @Scheduled(fixedDelayString = "${app.messaging.poll-ms:2000}")
    void publishDue() {
        deliveries.expire();
        legacy.expireLeases();
        if (email) deliveries.adoptLegacyEmail();
        if (inApp) deliveries.stage(INAPP);
        if (email) deliveries.stage(EMAIL);
        for (int i = 0; i < 12 && !Thread.currentThread().isInterrupted(); i++) {
            boolean didInApp = inApp && publish(INAPP);
            boolean didEmail = email && publish(EMAIL);
            if (!didInApp && !didEmail) break;
        }
    }

    private boolean publish(ChannelDeliveries.Channel channel) {
        var dispatch = deliveries.claim(channel);
        if (dispatch == null) return false;
        var correlation = new CorrelationData(dispatch.token());
        var message = MessageBuilder.withBody(json.writeValueAsBytes(new Envelope(1, dispatch.id(), dispatch.token())))
                .setContentType("application/json").setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                .setMessageId(Long.toString(dispatch.id())).setCorrelationId(dispatch.token()).build();
        String route = channel.name().toLowerCase(Locale.ROOT) + "." + dispatch.kind().toLowerCase(Locale.ROOT)
                .replace('_', '.');
        long started = System.nanoTime();
        String error = confirm(message, correlation, route);
        deliveries.confirm(dispatch, error);
        if (error != null) {
            LOG.warn("Notification publish failed deliveryId={} channel={} attempt={} durationMs={} code={}",
                    dispatch.id(), channel, dispatch.publishAttempts(),
                    TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started), error);
        }
        return error == null;
    }

    private String confirm(org.springframework.amqp.core.Message message, CorrelationData correlation, String route) {
        try {
            rabbit.send(EVENTS, route, message, correlation);
            var confirmation = correlation.getFuture().get(5, TimeUnit.SECONDS);
            if (correlation.getReturned() != null) return "UNROUTABLE";
            return confirmation.isAck() ? null : "BROKER_NACK";
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            return "PUBLISH_INTERRUPTED";
        } catch (TimeoutException timeout) {
            return "CONFIRM_TIMEOUT";
        } catch (ExecutionException | AmqpException unavailable) {
            return "BROKER_UNAVAILABLE";
        }
    }
}
