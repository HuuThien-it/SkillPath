package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;

final class GeminiAnswer {
    static String read(Map<?, ?> body) {
        if (body == null || !(body.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()
                || !(candidates.getFirst() instanceof Map<?, ?> candidate)
                || !"STOP".equals(candidate.get("finishReason"))
                || !(candidate.get("content") instanceof Map<?, ?> content)
                || !(content.get("parts") instanceof List<?> parts)) return "";
        StringBuilder answer = new StringBuilder();
        for (Object item : parts) {
            if (item instanceof Map<?, ?> part && !Boolean.TRUE.equals(part.get("thought"))
                    && part.get("text") instanceof String text && !text.isBlank()) {
                if (!answer.isEmpty()) answer.append('\n');
                answer.append(text);
            }
        }
        String text = answer.toString().strip();
        return text.length() <= 12000 ? text : "";
    }
    private GeminiAnswer() { }
}
