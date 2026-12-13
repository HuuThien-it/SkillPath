# Nền tảng SkillPath V3

SkillPath giữ kiến trúc modular monolith. Các module trong đợt hoàn thiện SRS cung cấp dữ liệu đã xác nhận, truy vấn theo quyền, nhật ký nghiệp vụ và thông báo sau commit. Các điểm tích hợp sau dành cho đợt V3.

| Hướng phát triển | Điểm tích hợp | Quy tắc cần giữ |
| --- | --- | --- |
| Skill Matrix | `employee_skills`, danh mục `skills`, mô tả cấp 1–5 | Dùng cấp do HR xác nhận, truy vấn tập hợp theo nhóm và kỹ năng, áp dụng `manager_employee_scope` trước khi tổng hợp. |
| Project Staffing | `employee_projects`, `employee_project_skills` và bộ lọc UC-11 | Tách dữ liệu năng lực đã xác nhận, kinh nghiệm dự án và khả dụng. Khi đọc lại danh sách chọn người, tính lại phạm vi truy cập. |
| Advanced Matching | `PositionService`, `position_skill_requirements` và `employee_skills` | Giữ cách tính FR-13 tại API đang dùng. Định phiên bản công thức khi có yêu cầu mới và lưu phiên bản trong kết quả cần truy vết. |
| Training Management | `courses`, `RoadmapService` và kết quả Skill Gap | Giữ snapshot mục tiêu đã lưu. Xét duyệt riêng cho dữ liệu phát sinh từ đào tạo trước khi thay đổi hồ sơ chính thức. |
| Talent Analytics | Nhật ký xét duyệt, audit quản trị, chu kỳ, hồ sơ và outbox | Xác định mẫu số, thời điểm chốt dữ liệu, phạm vi quyền và chính sách lưu giữ cho từng báo cáo. Dùng tổng hợp phía server và phân trang truy vấn chi tiết. |

Đặt quy tắc tính toán trong service của module nghiệp vụ. Tái sử dụng cùng nguồn cấp chính thức và phạm vi Manager. Với truy vấn lớn, lọc quyền trong SQL, dùng phép nối theo tập hợp, giới hạn kích thước và kiểm tra kế hoạch truy vấn trên dữ liệu QA. Độ trễ email và lịch sử lần thử được theo dõi riêng với thao tác nghiệp vụ.


## Skill Matrix V3.1

Module đọc trực tiếp cấp chính thức và phân công hiện hành. API trả phạm vi phân tích, số cặp đã đạt, mẫu số và chi tiết phù hợp với vai trò. [Đặc tả Skill Matrix](SKILL_MATRIX.md) mô tả khả năng tái sử dụng truy vấn phạm vi và cấp chính thức cho ứng viên Project Staffing V3.2, cũng như khả năng dùng các tử số và mẫu số đã định nghĩa trong Talent Analytics V3.5.

## Project Staffing V3.2

Staffing đọc cấp chính thức theo lô qua `OfficialSkillLevels`, áp dụng view Manager hiện hành và lưu snapshot yêu cầu theo vai trò dự án. Migration 24 bổ sung dự án, nhu cầu, shortlist, đề xuất, phân công và nhật ký. Lịch sử hoàn thành nằm trên hồ sơ nhân viên theo nguồn hệ thống. Xem [kiến trúc, nghiệp vụ và điểm mở rộng V3.3](PROJECT_STAFFING.md).


## V3.2.1

Outbox giao dịch dùng bảng hiện có với hàng giao độc lập theo kênh và RabbitMQ AMQP 0.9.1. Notification Center kiểm tra lại quyền khi đọc. Work Center tổng hợp trạng thái hiện hành trực tiếp từ từng module. Staffing bổ sung lịch sử quyết định, danh sách đề xuất và bộ lọc phân công. Quan hệ với FR-02, FR-07–09, FR-14, FR-16, UC-11 và các khác biệt so với SRS được ghi trong [ma trận truy vết](SRS_TRACEABILITY.md).

## Advanced Matching V3.3

Migration 29 và công thức weighted-v1 mở rộng module Staffing. Phạm vi gồm policy, availability, so sánh, cơ hội Employee và snapshot quyết định. Giữ modular monolith, phạm vi Manager, quyền quyết định của HR và hạ tầng notification V3.2.1. [Thiết kế](ADVANCED_MATCHING.md) · [Thuật toán](MATCHING_ALGORITHM.md).
