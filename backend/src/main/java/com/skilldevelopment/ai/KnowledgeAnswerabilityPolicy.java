package com.skilldevelopment.ai;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/** Conservative local FAQ gate. A match permits local reference use only, never provider export. */
final class KnowledgeAnswerabilityPolicy {
    record Faq(String articleId, String question, List<String> variants) {
        Faq { variants = List.copyOf(variants); }
    }
    record LocalSelection(String matchedQuestion, KnowledgeRetriever.Chunk reference) { }
    private record Entry(Faq faq, String form) { }
    static final List<Faq> FAQS = List.of(
        new Faq("skill-approval", "Ai là người xác nhận cuối cùng đề xuất kỹ năng?", List.of("Quy trình xét duyệt kỹ năng", "HR duyệt xong thì kỹ năng có vào hồ sơ chính thức chưa?")),
        new Faq("evidence", "Tải minh chứng có tự tạo kỹ năng chính thức không?", List.of("Tải bằng cấp lên có tự động công nhận năng lực không?", "Minh chứng và bổ sung hồ sơ")),
        new Faq("skill-gap", "Skill Gap được tính như thế nào?", List.of("Khoảng cách kỹ năng", "Khoang cach ky nang", "Chênh lệch trình độ với chuẩn chức danh")),
        new Faq("roadmap", "Roadmap được tạo từ đâu?", List.of("Lộ trình phát triển năng lực", "Khóa học trong roadmap lấy từ đâu?")),
        new Faq("job-recommendations", "Gợi ý vị trí công việc được tính như thế nào?", List.of("Gợi ý vị trí công việc", "Ngưỡng phù hợp 70% tính thế nào?")),
        new Faq("manager-scope", "Phạm vi quyền Manager", List.of("Chuyển phòng ban có ảnh hưởng phân công Manager không?", "Nhân sự chuyển bộ phận còn thuộc quyền quản lý không?")),
        new Faq("account-administration", "Đổi vai trò thì JWT đang dùng có còn hiệu lực?", List.of("Quản trị tài khoản", "Vô hiệu hóa phiên đăng nhập")),
        new Faq("competency-dashboard", "Đọc báo cáo năng lực", List.of("Báo cáo năng lực có tách hàng chờ HR và Manager?")),
        new Faq("assessment-cycles", "Chu kỳ đánh giá chụp danh sách thành viên lúc nào?", List.of("Chu kỳ đánh giá năng lực", "Ai quản lý đợt đánh giá định kỳ?")),
        new Faq("copilot-demo", "Giới hạn an toàn của Copilot", List.of("Chat tự do có lưu hội thoại không?", "Copilot có gửi lịch sử câu hỏi lên Gemini không?"))
    );
    private static final Map<String, Entry> INDEX = buildIndex();
    private final KnowledgeBase knowledge;
    private final KnowledgeRetriever retriever;

    KnowledgeAnswerabilityPolicy(KnowledgeBase knowledge) {
        this.knowledge = Objects.requireNonNull(knowledge);
        this.retriever = new KnowledgeRetriever(knowledge);
    }

    /** Role must come from validated server authentication. No raw query is retained or exported. */
    Optional<LocalSelection> select(String role, String question) {
        if (question == null || question.isBlank() || question.length() > KnowledgeRetriever.MAX_QUERY ||
                question.codePoints().anyMatch(c -> Character.isISOControl(c) || Character.getType(c) == Character.FORMAT))
            return Optional.empty();
        Entry entry = INDEX.get(normalize(question));
        if (entry == null || knowledge.find(role, entry.faq().articleId()).isEmpty()) return Optional.empty();
        // Retrieve using the fixed, server-owned matched form, never appended user text.
        // A role-scoped exact FAQ match is not sufficient if retrieval cannot return its source.
        return retriever.search(role, entry.form(), KnowledgeRetriever.MAX_RESULTS).stream()
            .map(KnowledgeRetriever.Hit::chunk)
            .filter(c -> c.id().equals(entry.faq().articleId()))
            .findFirst().map(c -> new LocalSelection(entry.form(), c));
    }

    private static Map<String, Entry> buildIndex() {
        var index = new LinkedHashMap<String, Entry>();
        for (Faq faq : FAQS) {
            var forms = new java.util.ArrayList<>(faq.variants());
            forms.add(faq.question());
            for (String form : forms) {
                if (index.putIfAbsent(normalize(form), new Entry(faq, form)) != null)
                    throw new IllegalStateException("Duplicate FAQ form");
            }
        }
        return Map.copyOf(index);
    }
    private static String normalize(String value) {
        String text = Normalizer.normalize(value, Normalizer.Form.NFC).toLowerCase(Locale.ROOT)
            .strip().replaceAll(" +", " ");
        return text.endsWith("?") ? text.substring(0, text.length() - 1).strip() : text;
    }
}
