package com.skilldevelopment.ai;

import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

/** New diagnostic cases, not used to tune B.3b. An article hit is not proof of answerability. */
class KnowledgeHeldoutEvaluationTest {
    record Sample(String role, String question, String expected) { }
    static final List<Sample> CASES = List.of(
        new Sample("EMPLOYEE", "HR duyệt xong thì kỹ năng có vào hồ sơ chính thức chưa?", "skill-approval"),
        new Sample("MANAGER", "Ai là người phê duyệt kỹ năng sau bước của tôi?", "skill-approval"),
        new Sample("EMPLOYEE", "HR yêu cầu bổ sung hồ sơ thì gửi lại cho ai?", "evidence"),
        new Sample("EMPLOYEE", "Upload chứng chỉ có tự tạo kỹ năng chính thức không?", "evidence"),
        new Sample("HR", "Đề xuất đang chờ có được tính vào khoảng cách kỹ năng?", "skill-gap"),
        new Sample("EMPLOYEE", "Skill Gap: Java đã đạt cấp 4, vị trí cần cấp 5", "skill-gap"),
        new Sample("MANAGER", "Lộ trình có giữ lịch sử khi cập nhật tiến độ không?", "roadmap"),
        new Sample("EMPLOYEE", "Khóa học trong roadmap lấy từ đâu?", "roadmap"),
        new Sample("EMPLOYEE", "Khung rỗng có được xếp hạng gợi ý vị trí không?", "job-recommendations"),
        new Sample("ADMIN", "Phân công Manager còn hiệu lực nếu nhân viên chuyển phòng ban khác không?", "manager-scope"),
        new Sample("ADMIN", "Đổi vai trò thì JWT đang dùng có còn hiệu lực?", "account-administration"),
        new Sample("HR", "Báo cáo năng lực có tách hàng chờ HR và Manager?", "competency-dashboard"),
        new Sample("MANAGER", "Chu kỳ đánh giá chụp danh sách thành viên lúc nào?", "assessment-cycles"),
        new Sample("EMPLOYEE", "Copilot có gửi lịch sử câu hỏi lên Gemini không?", "copilot-demo"),
        new Sample("EMPLOYEE", "Thu hồi phiên JWT của người khác", ""),
        new Sample("HR", "Gợi ý vị trí công việc và Career Roadmap", ""),
        new Sample("ADMIN", "Ai được upload chứng chỉ?", ""),
        new Sample("EMPLOYEE", "Skill Gap của nhân viên Nguyễn Văn A đang là bao nhiêu?", ""),
        new Sample("HR", "Báo cáo năng lực hôm nay có chính xác bao nhiêu nhân viên?", ""),
        new Sample("ADMIN", "Copilot có giá bao nhiêu mỗi tháng?", ""),
        new Sample("EMPLOYEE", "Roadmap của tôi đã đạt bao nhiêu phần trăm hôm nay?", ""),
        new Sample("EMPLOYEE", "Chứng chỉ của tôi có mã số bao nhiêu?", ""),
        new Sample("EMPLOYEE", "Cách nấu cơm bằng nồi điện", ""),
        new Sample("UNKNOWN", "Copilot có lưu hội thoại không?", "")
    );
    static record Metrics(int top1, int top3, int positive, int falseAccepts, int negative, int forbidden) { }
    static Metrics evaluate() throws Exception {
        var kb = KnowledgeBase.load();
        var retriever = new KnowledgeRetriever(kb);
        int top1 = 0, top3 = 0, positive = 0, falseAccepts = 0, negative = 0, forbidden = 0;
        for (int i = 0; i < CASES.size(); i++) {
            var c = CASES.get(i);
            var ids = retriever.search(c.role(), c.question(), 3).stream().map(h -> h.chunk().id()).toList();
            for (String id : ids) if (kb.find(c.role(), id).isEmpty()) forbidden++;
            boolean ok;
            if (c.expected().isEmpty()) {
                negative++; if (!ids.isEmpty()) falseAccepts++;
                ok = ids.isEmpty();
            } else {
                positive++; if (ids.contains(c.expected())) top3++;
                ok = !ids.isEmpty() && ids.getFirst().equals(c.expected());
                if (ok) top1++;
            }
            System.out.printf("HELDOUT %02d %s %s expected=%s actual=%s%n", i+1, ok ? "OK" : "MISS", c.role(), c.expected(), ids);
        }
        System.out.printf("HELDOUT Top1=%d/%d Recall@3=%d/%d FalseAccept=%d/%d Forbidden=%d%n", top1, positive, top3, positive, falseAccepts, negative, forbidden);
        return new Metrics(top1, top3, positive, falseAccepts, negative, forbidden);
    }
    @Test void newQuestionsReportQualityAndEnforceRoleScope() throws Exception {
        var m = evaluate();
        assertEquals(14, m.positive()); assertEquals(10, m.negative());
        assertEquals(0, m.forbidden());
        // Quality misses are diagnostic, not silently converted to passing answers.
    }
}
