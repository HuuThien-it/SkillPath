package com.skilldevelopment.ai;

import java.util.List;
import java.util.Set;

/** Fixed prompts only: no identity, user text, records or document content leave SkillPath. */
final class CopilotCatalog {
    record Topic(String id, String label, String question, String prompt, Set<String> roles) { }
    private static final Set<String> ALL = Set.of("ADMIN", "HR", "MANAGER", "EMPLOYEE");
    private static final List<Topic> TOPICS = List.of(
        new Topic("skill-gap", "Phân tích Skill Gap", "Phân tích khoảng cách kỹ năng như thế nào?",
            "Giải thích Skill Gap bằng ví dụ hoàn toàn giả lập: Java hiện tại 3/5, mục tiêu 4/5; SQL hiện tại 2/5, mục tiêu 4/5. Nêu cách tính và ưu tiên học tập.", Set.of("EMPLOYEE")),
        new Topic("roadmap", "Lộ trình nghề nghiệp", "Lập lộ trình học Spring Boot trong 4 tuần.",
            "Đề xuất lộ trình học Spring Boot trong 4 tuần cho một lập trình viên giả định. Mỗi tuần có mục tiêu, bài tập và tiêu chí tự đánh giá.", Set.of("EMPLOYEE")),
        new Topic("team-learning", "Đào tạo đội ngũ", "Làm sao lập kế hoạch đào tạo cho đội ngũ?",
            "Giải thích cách lập kế hoạch đào tạo cho đội kỹ thuật giả định, dựa trên kỹ năng thiếu và mục tiêu học tập. Không đánh giá hay xếp hạng cá nhân.", Set.of("MANAGER", "HR")),
        new Topic("analytics", "Đọc báo cáo năng lực", "Đọc tỷ lệ đáp ứng khung năng lực như thế nào?",
            "Giải thích báo cáo năng lực với ví dụ giả lập: 30 yêu cầu, 18 đáp ứng. Nêu công thức, hạn chế của số liệu và cách kiểm tra nguồn. Không suy diễn hiệu suất nhân viên.", Set.of("ADMIN", "HR", "MANAGER")),
        new Topic("governance", "Quản trị AI an toàn", "Cần kiểm soát những gì khi triển khai AI?",
            "Đưa checklist quản trị trợ lý AI doanh nghiệp: phân quyền, bảo mật, giới hạn chi phí, đánh giá chất lượng và giám sát của con người.", Set.of("ADMIN")),
        new Topic("skills", "Hiểu khung năng lực", "Khung năng lực và kỹ năng chính thức có ý nghĩa gì?",
            "Giải thích khái niệm khung năng lực, mức kỹ năng từ 1 đến 5, minh chứng và lộ trình phát triển. Không giả định có dữ liệu thật của bất kỳ người nào.", ALL)
    );
    static List<Topic> forRole(String role) {
        return role == null ? List.of() : TOPICS.stream().filter(t -> t.roles().contains(role)).toList();
    }
    static Topic find(String role, String id) {
        return forRole(role).stream().filter(t -> t.id().equals(id)).findFirst().orElse(null);
    }
    private CopilotCatalog() { }
}
