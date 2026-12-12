package com.skilldevelopment.notification;

import java.util.ArrayList;
import java.util.List;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Declarable;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "app.messaging.enabled", havingValue = "true")
class RabbitNotificationTopology {
    static final String EVENTS = "skillpath.events";
    static final String DEAD = "skillpath.notification.dead";
    static final String INAPP = "skillpath.notification.inapp";
    static final String EMAIL = "skillpath.notification.email";

    @Bean
    Declarables notificationTopology() {
        var events = new TopicExchange(EVENTS, true, false);
        var dead = new TopicExchange(DEAD, true, false);
        var topology = new ArrayList<Declarable>(List.of(events, dead));
        for (String name : List.of(INAPP, EMAIL)) {
            var queue = QueueBuilder.durable(name).quorum().deadLetterExchange(DEAD).deadLetterRoutingKey(name).build();
            var dlq = QueueBuilder.durable(name + ".dlq").quorum().build();
            topology.add(queue);
            topology.add(dlq);
            topology.add(BindingBuilder.bind(queue).to(events).with(name.substring(name.lastIndexOf('.') + 1) + ".#"));
            topology.add(BindingBuilder.bind(dlq).to(dead).with(name));
        }
        return new Declarables(topology);
    }
}
