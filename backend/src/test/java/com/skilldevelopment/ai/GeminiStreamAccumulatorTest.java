package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GeminiStreamAccumulatorTest {
    private static Map<String,Object> chunk(String text, String reason, boolean thought) {
        var candidate = new java.util.HashMap<String,Object>();
        candidate.put("content", Map.of("parts", List.of(Map.of("text", text, "thought", thought))));
        if (reason != null) candidate.put("finishReason", reason);
        return Map.of("candidates", List.of(candidate));
    }
    @Test void preservesTextBoundariesAndStop() {
        var a = new GeminiStreamAccumulator();
        assertEquals("Xin", a.accept(chunk("Xin", null, false)));
        assertEquals(" chào", a.accept(chunk(" chào", null, false)));
        a.accept(chunk("!", "STOP", false));
        assertEquals("Xin chào!", a.complete());
    }
    @Test void suppressesThoughtAndMetadata() {
        var a = new GeminiStreamAccumulator();
        assertEquals("", a.accept(chunk("internal", null, true)));
        assertEquals("", a.accept(Map.of("usageMetadata", Map.of("totalTokenCount", 12))));
        a.accept(chunk("visible", null, false));
        a.accept(Map.of("candidates", List.of(Map.of("finishReason", "STOP"))));
        assertEquals("visible", a.complete());
    }
    @Test void incompleteEofIsNotSuccess() {
        var a = new GeminiStreamAccumulator(); a.accept(chunk("partial", null, false));
        assertThrows(IllegalArgumentException.class, a::complete);
    }
    @Test void rejectsMaxTokensAndSafety() {
        for (String reason : List.of("MAX_TOKENS", "SAFETY")) {
            var a = new GeminiStreamAccumulator();
            assertThrows(IllegalArgumentException.class, () -> a.accept(chunk("partial", reason, false)));
            assertThrows(IllegalArgumentException.class, a::complete);
        }
    }
    @Test void rejectsBlockedPromptAndBlankStop() {
        var a = new GeminiStreamAccumulator();
        assertThrows(IllegalArgumentException.class, () -> a.accept(Map.of("promptFeedback", Map.of("blockReason", "SAFETY"))));
        a.accept(chunk(" ", "STOP", false));
        assertThrows(IllegalArgumentException.class, a::complete);
    }
    @Test void capsAnswerSize() {
        var a = new GeminiStreamAccumulator(); a.accept(chunk("x".repeat(12000), null, false));
        assertThrows(IllegalArgumentException.class, () -> a.accept(chunk("x", null, false)));
    }
}
