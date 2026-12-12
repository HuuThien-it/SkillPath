package com.skilldevelopment.notification;

import static com.skilldevelopment.notification.ChannelDeliveries.Channel.INAPP;
import static com.skilldevelopment.notification.RabbitNotificationTopology.EVENTS;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import tools.jackson.databind.ObjectMapper;

class NotificationPublisherTest {
    private final ChannelDeliveries store = mock(ChannelDeliveries.class);
    private final RabbitTemplate rabbit = mock(RabbitTemplate.class);
    private final NotificationPublisher publisher = new NotificationPublisher(store, mock(NotificationDelivery.class),
            rabbit, new ObjectMapper(), true, false);
    private final ChannelDeliveries.Dispatch dispatch =
            new ChannelDeliveries.Dispatch(17, "STAFF_ASSIGN_CREATED", 1, UUID.randomUUID().toString());

    @Test
    void recordsBrokerNackAsFailure() {
        when(store.claim(INAPP)).thenReturn(dispatch);
        doAnswer(invocation -> {
            CorrelationData correlation = invocation.getArgument(3);
            correlation.getFuture().complete(new CorrelationData.Confirm(false, "QA"));
            return null;
        }).when(rabbit).send(eq(EVENTS), eq("inapp.staff.assign.created"), any(), any(CorrelationData.class));

        publisher.publishDue();

        verify(store).confirm(dispatch, "BROKER_NACK");
    }

    @Test
    void recordsConfirmTimeoutAsFailure() {
        when(store.claim(INAPP)).thenReturn(dispatch);

        publisher.publishDue();

        verify(store).confirm(dispatch, "CONFIRM_TIMEOUT");
    }
}
