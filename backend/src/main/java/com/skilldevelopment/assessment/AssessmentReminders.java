package com.skilldevelopment.assessment;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnExpression("${app.notifications.enabled:false} or ${app.messaging.enabled:false}")
class AssessmentReminders {
    private final AssessmentCycles cycles;

    AssessmentReminders(AssessmentCycles cycles) { this.cycles = cycles; }

    @Scheduled(fixedDelay = 60000)
    void enqueue() { cycles.queueReminders(); }
}
