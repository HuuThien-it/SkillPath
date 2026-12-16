package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;

/** Accumulates visible text deltas only; incomplete responses are never cacheable. */
final class GeminiStreamAccumulator {
    private final StringBuilder text = new StringBuilder();
    private boolean stopped;
    String accept(Map<?, ?> chunk) {
        if (stopped) return "";
        if (chunk.get("promptFeedback") instanceof Map<?, ?> feedback
                && feedback.get("blockReason") instanceof String reason
                && !reason.equals("BLOCK_REASON_UNSPECIFIED")) throw new IllegalArgumentException("BLOCKED");
        if (!(chunk.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()) return "";
        if (!(candidates.getFirst() instanceof Map<?, ?> candidate)) throw new IllegalArgumentException("INVALID_CHUNK");
        if (candidate.get("finishReason") instanceof String reason && !reason.equals("FINISH_REASON_UNSPECIFIED")) {
            if (!reason.equals("STOP")) throw new IllegalArgumentException("INCOMPLETE");
            stopped = true;
        }
        StringBuilder delta = new StringBuilder();
        if (candidate.get("content") instanceof Map<?, ?> content && content.get("parts") instanceof List<?> parts) {
            for (Object item : parts) {
                if (item instanceof Map<?, ?> part && !Boolean.TRUE.equals(part.get("thought"))
                        && part.get("text") instanceof String value) {
                    if ((long) text.length() + delta.length() + value.length() > 12000)
                        throw new IllegalArgumentException("OUTPUT_LIMIT");
                    delta.append(value);
                }
            }
        }
        text.append(delta);
        return delta.toString();
    }
    boolean stopped() { return stopped; }
    String complete() {
        if (!stopped || text.toString().isBlank()) throw new IllegalArgumentException("INCOMPLETE");
        return text.toString();
    }
}
