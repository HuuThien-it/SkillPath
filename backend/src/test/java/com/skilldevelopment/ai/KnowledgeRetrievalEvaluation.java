package com.skilldevelopment.ai;

import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Offline, labeled retrieval evaluation. No network or application startup. */
final class KnowledgeRetrievalEvaluation {
    record Case(String role, String query, String expected) { }
    record Result(Case sample, List<String> actual, int rank, int forbidden) { }
    record Summary(List<Result> rows, int positives, int top1, int top3,
                   double mrr3, int negatives, int falseAccepts, int forbidden) { }

    // Empty expected ID means the curated corpus cannot answer the query for this role.
    static final List<Case> CASES = List.of(
        new Case("EMPLOYEE", "Ai là người xác nhận cuối cùng đề xuất kỹ năng?", "skill-approval"),
        new Case("MANAGER", "Quy trình đánh giá kỹ năng của nhân viên", "skill-approval"),
        new Case("HR", "Quy trình xét duyệt kỹ năng", "skill-approval"),
        new Case("EMPLOYEE", "Tôi nộp chứng chỉ bổ sung ở bước nào?", "evidence"),
        new Case("EMPLOYEE", "Minh chung va bo sung ho so", "evidence"),
        new Case("MANAGER", "Quyền đọc tệp minh chứng", "evidence"),
        new Case("EMPLOYEE", "Skill Gap được tính như thế nào?", "skill-gap"),
        new Case("HR", "Khoang cach ky nang", "skill-gap"),
        new Case("EMPLOYEE", "Java cấp 3 yêu cầu cấp 4 thì thiếu bao nhiêu?", "skill-gap"),
        new Case("EMPLOYEE", "Lộ trình phát triển năng lực", "roadmap"),
        new Case("MANAGER", "Xem tiến độ lộ trình của nhân viên", "roadmap"),
        new Case("EMPLOYEE", "Career roadmap và gợi ý khóa học", "roadmap"),
        new Case("EMPLOYEE", "Goi y vi tri cong viec", "job-recommendations"),
        new Case("EMPLOYEE", "Ngưỡng phù hợp 70% tính thế nào?", "job-recommendations"),
        new Case("MANAGER", "Phạm vi quyền Manager", "manager-scope"),
        new Case("HR", "Chuyển phòng ban có ảnh hưởng phân công Manager không?", "manager-scope"),
        new Case("ADMIN", "Quản trị tài khoản", "account-administration"),
        new Case("ADMIN", "Thu hoi phien JWT cu", "account-administration"),
        new Case("HR", "Đọc báo cáo năng lực", "competency-dashboard"),
        new Case("MANAGER", "Báo cáo hàng chờ xét duyệt và kỹ năng chính thức", "competency-dashboard"),
        new Case("HR", "Chu kỳ đánh giá năng lực", "assessment-cycles"),
        new Case("EMPLOYEE", "Ai quản lý đợt đánh giá định kỳ?", "assessment-cycles"),
        new Case("ADMIN", "Giới hạn an toàn của Copilot", "copilot-demo"),
        new Case("EMPLOYEE", "Chat tự do có lưu hội thoại không?", "copilot-demo"),
        new Case("EMPLOYEE", "Chênh lệch trình độ với chuẩn chức danh", "skill-gap"),
        new Case("EMPLOYEE", "Kế hoạch phát triển nghề nghiệp cá nhân", "roadmap"),
        new Case("ADMIN", "Vô hiệu hóa phiên đăng nhập", "account-administration"),
        new Case("HR", "Ai có thẩm quyền chốt kết quả tự đánh giá?", "skill-approval"),
        new Case("MANAGER", "Nhân sự chuyển bộ phận còn thuộc quyền quản lý không?", "manager-scope"),
        new Case("EMPLOYEE", "Tải bằng cấp lên có tự động công nhận năng lực không?", "evidence"),
        new Case("EMPLOYEE", "Quản trị tài khoản", ""),
        new Case("MANAGER", "Thu hồi phiên JWT cũ", ""),
        new Case("HR", "Gợi ý vị trí công việc", ""),
        new Case("ADMIN", "Skill Gap được tính như thế nào?", ""),
        new Case("EMPLOYEE", "Hôm nay thời tiết ra sao?", ""),
        new Case("HR", "Quang phổ thiên hà", ""),
        new Case("EMPLOYEE", "Mức lương tháng này của tôi là bao nhiêu?", ""),
        new Case("HR", "Cho biết số nhân viên hiện tại", ""),
        new Case("UNKNOWN", "Giới hạn an toàn của Copilot", ""),
        new Case("EMPLOYEE", "Tôi muốn biết cách làm như thế nào?", "")
    );

    static Summary evaluate() throws Exception {
        var base = KnowledgeBase.load();
        var retriever = new KnowledgeRetriever(base);
        var rows = new java.util.ArrayList<Result>();
        int positive = 0, top1 = 0, top3 = 0, negative = 0, falseAccepts = 0, forbidden = 0;
        double reciprocal = 0;
        for (Case c : CASES) {
            var hits = retriever.search(c.role(), c.query(), 3);
            var actual = hits.stream().map(h -> h.chunk().id()).toList();
            var allowed = base.forRole(c.role()).stream().map(KnowledgeBase.Article::id).collect(java.util.stream.Collectors.toSet());
            if (!c.expected().isEmpty() && !allowed.contains(c.expected())) throw new IllegalStateException("Invalid expected label");
            int leaked = (int) actual.stream().filter(id -> !allowed.contains(id)).count();
            forbidden += leaked;
            int rank = c.expected().isEmpty() ? 0 : actual.indexOf(c.expected()) + 1;
            if (c.expected().isEmpty()) {
                negative++;
                if (!actual.isEmpty()) falseAccepts++;
            } else {
                positive++;
                if (rank == 1) top1++;
                if (rank > 0) { top3++; reciprocal += 1.0 / rank; }
            }
            rows.add(new Result(c, actual, rank, leaked));
        }
        return new Summary(List.copyOf(rows), positive, top1, top3, reciprocal / positive, negative, falseAccepts, forbidden);
    }

    public static void main(String[] args) throws Exception {
        var s = evaluate();
        for (Result r : s.rows()) {
            boolean correct = r.sample().expected().isEmpty() ? r.actual().isEmpty() : r.rank() == 1;
            System.out.printf("%s | %s | %s | expected=%s | actual=%s | rank=%d%n", correct ? "OK" : "MISS", r.sample().role(), r.sample().query(), r.sample().expected(), r.actual(), r.rank());
        }
        System.out.printf(Locale.ROOT, "Top1=%d/%d; Recall@3=%d/%d; MRR@3=%.4f; False accepts=%d/%d; Forbidden=%d%n", s.top1(), s.positives(), s.top3(), s.positives(), s.mrr3(), s.falseAccepts(), s.negatives(), s.forbidden());
    }
}
