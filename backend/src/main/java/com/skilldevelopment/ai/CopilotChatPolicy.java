package com.skilldevelopment.ai;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Demo-only guard. Not a general-purpose PII detector. No data tools or database access. */
final class CopilotChatPolicy {
    static final int QUESTION_LIMIT = 600;
    static final int ANSWER_LIMIT = 1600;
    static final int HISTORY_LIMIT = 3;
    record Turn(String question, String answer) { }
    private static final Pattern SENSITIVE = Pattern.compile(
        "(?iu)(?:[\\p{L}\\p{N}._%+-]+@[\\p{L}\\p{N}.-]+\\.[\\p{L}]{2,}|"
        + "(?:\\+?\\d[ .()\\-]*){9,}\\d|"
        + "(?:AIza[\\w-]{20,}|eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+)|"
        + "(?:api[ _-]?key|password|mật khẩu|secret|token)\\s*[:=]\\s*\\S+)");
    static List<Map<String, Object>> contents(String question, List<Turn> history, Boolean confirmed) {
        if (!Boolean.TRUE.equals(confirmed)) throw new IllegalArgumentException("DEMO_CONFIRMATION_REQUIRED");
        if (history == null || history.size() > HISTORY_LIMIT) throw new IllegalArgumentException("INVALID_HISTORY");
        var result = new ArrayList<Map<String, Object>>();
        for (Turn turn : history) {
            if (turn == null) throw new IllegalArgumentException("INVALID_HISTORY");
            result.add(content("user", checked(turn.question(), QUESTION_LIMIT)));
            result.add(content("model", checked(turn.answer(), ANSWER_LIMIT)));
        }
        result.add(content("user", checked(question, QUESTION_LIMIT)));
        return List.copyOf(result);
    }
    private static String checked(String raw, int limit) {
        if (raw == null || raw.length() > limit || raw.isBlank()
                || raw.codePoints().anyMatch(c -> (Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t')
                    || Character.getType(c) == Character.FORMAT || Character.getType(c) == Character.SURROGATE))
            throw new IllegalArgumentException("INVALID_CHAT_TEXT");
        // Normalize for inspection only; preserve the original permitted text in the request.
        String inspected = Normalizer.normalize(raw, Normalizer.Form.NFKC);
        if (SENSITIVE.matcher(raw).find() || SENSITIVE.matcher(inspected).find())
            throw new IllegalArgumentException("POSSIBLE_SENSITIVE_TEXT");
        return raw.strip();
    }
    private static Map<String, Object> content(String role, String text) {
        return Map.of("role", role, "parts", List.of(Map.of("text", text)));
    }
    private CopilotChatPolicy() { }
}
