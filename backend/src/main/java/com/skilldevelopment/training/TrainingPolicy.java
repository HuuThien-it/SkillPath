package com.skilldevelopment.training;

/** Pure state machine. Authorization and locking are handled by TrainingService. */
public final class TrainingPolicy {
    public enum Status { ASSIGNED, IN_PROGRESS, PENDING_COMPLETION, COMPLETED, CANCELLED }
    enum Action { PROGRESS, SUBMIT, CONFIRM, RETURN, CANCEL }
    record State(Status status, int progress) { }

    private TrainingPolicy() { }

    static State transition(State current, Action action, Integer progress, String reason) {
        var status = current.status();
        if (status == Status.COMPLETED || status == Status.CANCELLED) {
            throw new IllegalStateException("Training is terminal");
        }
        return switch (action) {
            case PROGRESS -> {
                if (status != Status.ASSIGNED && status != Status.IN_PROGRESS) throw new IllegalStateException("Progress unavailable");
                if (progress == null || progress < 0 || progress > 100) throw new IllegalArgumentException("Invalid progress");
                yield new State(Status.IN_PROGRESS, progress);
            }
            case SUBMIT -> {
                if (status != Status.IN_PROGRESS || current.progress() != 100) throw new IllegalStateException("Complete learning before submitting");
                yield new State(Status.PENDING_COMPLETION, 100);
            }
            case CONFIRM -> {
                if (status != Status.PENDING_COMPLETION) throw new IllegalStateException("Not awaiting completion");
                yield new State(Status.COMPLETED, 100);
            }
            case RETURN -> {
                if (status != Status.PENDING_COMPLETION) throw new IllegalStateException("Not awaiting completion");
                requireReason(reason);
                yield new State(Status.IN_PROGRESS, 100);
            }
            case CANCEL -> {
                requireReason(reason);
                yield new State(Status.CANCELLED, current.progress());
            }
        };
    }

    private static void requireReason(String reason) {
        if (reason == null || reason.isBlank() || reason.strip().length() > 500) throw new IllegalArgumentException("Reason required");
    }
}
