package com.skilldevelopment.assessment;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.notifications.enabled", havingValue = "true")
class AssessmentReminders {
    private final AssessmentCycles cycles;

    AssessmentReminders(AssessmentCycles cycles) { this.cycles = cycles; }

    @Scheduled(fixedDelay = 60000)
    void enqueue() { cycles.queueReminders(); }
}
