package com.skilldevelopment.training;

import java.net.URI;

/** Learning progress is computed from Manager-accepted tasks, not user-supplied percentages. */
final class TrainingTaskPolicy {
    enum Status { PENDING, SUBMITTED, ACCEPTED, RETURNED }
    private TrainingTaskPolicy() { }

    static int progress(long accepted, long total) {
        if (total < 1 || accepted < 0 || accepted > total) throw new IllegalArgumentException("Invalid task counts");
        return (int)(100 * accepted / total);
    }
    static Status submit(Status current, String text) {
        if (current != Status.PENDING && current != Status.RETURNED) throw new IllegalStateException("Task not editable");
        if (text == null || text.strip().length() < 20 || text.strip().length() > 2000) throw new IllegalArgumentException("Learning result required");
        return Status.SUBMITTED;
    }
    static Status review(Status current, boolean accept, String reason) {
        if (current != Status.SUBMITTED) throw new IllegalStateException("Task not submitted");
        if (!accept) requireReason(reason);
        return accept ? Status.ACCEPTED : Status.RETURNED;
    }
    static void requireReason(String reason) {
        if (reason == null || reason.isBlank() || reason.strip().length() > 500) throw new IllegalArgumentException("Review reason required");
    }
    static String evidence(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String text=raw.strip();
        URI uri=URI.create(text);
        if (text.length()>500 || !"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null)
            throw new IllegalArgumentException("HTTPS evidence URL required");
        return text;
    }
}
