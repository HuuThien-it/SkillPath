package com.skilldevelopment.ai;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** External-provider demo boundary. Never export private corpus chunks or user text. */
final class GroundedDemoPolicy {
    record Source(String id, String title, String excerpt, String version) { }
    record Demo(String articleId, String matchedQuestion, String promptQuestion, Source source) {
        List<Map<String, Object>> contents() {
            String prompt = "Chỉ giải thích ví dụ giả lập sau đây bằng tiếng Việt, tối đa 100 từ. "
                + "Không thêm dữ kiện, không suy diễn quy tắc SkillPath hoặc dữ liệu thật. "
                + "Không tự tạo nguồn, liên kết hay mã trích dẫn.\nCâu hỏi: " + promptQuestion
                + "\nVí dụ giả lập: " + source.excerpt();
            return List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt))));
        }
    }
    private static final List<Demo> DEMOS = List.of(
        new Demo("skill-gap", "Skill Gap được tính như thế nào?", "Giải thích khoảng cách kỹ năng trong ví dụ này.",
            new Source("demo-gap-01", "Ví dụ giả lập về Skill Gap", "Trong ví dụ học tập giả lập, một người đạt cấp 2 và mục tiêu là cấp 4. Khoảng cách cần bù là 4 trừ 2, bằng 2 cấp. Đây chỉ là phép tính minh họa.", "synthetic-demo-v1")),
        new Demo("roadmap", "Roadmap được tạo từ đâu?", "Giải thích cách xây dựng lộ trình trong ví dụ này.",
            new Source("demo-roadmap-01", "Ví dụ giả lập về lộ trình học", "Trong ví dụ học tập giả lập, người học muốn cải thiện SQL. Lộ trình gồm học truy vấn cơ bản, luyện JOIN, sau đó làm bài tập nhỏ. Các bước được chọn theo kỹ năng cần cải thiện.", "synthetic-demo-v1"))
    );
    private final KnowledgeAnswerabilityPolicy local;
    GroundedDemoPolicy(KnowledgeBase knowledge) { local = new KnowledgeAnswerabilityPolicy(knowledge); }
    Optional<Demo> select(String role, String question) {
        return local.select(role, question).flatMap(match -> DEMOS.stream()
            .filter(d -> d.articleId().equals(match.reference().id()) && d.matchedQuestion().equals(match.matchedQuestion()))
            .findFirst());
    }
    static final int MAX_ANSWER = 2000;
    static String validateAnswer(String value) {
        if (value == null || value.isBlank() || value.length() > MAX_ANSWER ||
            value.codePoints().anyMatch(c -> (Character.isISOControl(c) && c != '\n' && c != '\r' && c != '\t') || Character.getType(c) == Character.FORMAT))
            throw new IllegalArgumentException("INVALID_DEMO_ANSWER");
        // No provider-authored source IDs or links in this plain-text demo.
        String lower = value.toLowerCase(java.util.Locale.ROOT);
        if (value.contains("[") || value.contains("]") || value.contains("<") || value.contains(">") ||
            lower.contains("http:") || lower.contains("https:") || lower.contains("www."))
            throw new IllegalArgumentException("INVALID_DEMO_ANSWER");
        return value.strip();
    }
}
