package com.skilldevelopment.notification;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
class WorkflowEmailAddressPolicy {
    private final String allowedRecipient;

    WorkflowEmailAddressPolicy(@Value("${app.messaging.workflow-email-recipient:}") String allowedRecipient) {
        this.allowedRecipient = allowedRecipient.strip();
    }

    boolean permits(String address) {
        return !allowedRecipient.isEmpty() && allowedRecipient.equals(address);
    }
}
