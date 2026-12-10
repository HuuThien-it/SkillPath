# Dự kiến mở rộng CSDL theo SRS — chưa tạo ở phase 1

Bảng `skills` là bảng duy nhất trong script chạy ở phase 1. Không nên vội thêm các bảng giả khi chưa có API tương ứng.

Khi triển khai đủ SRS sẽ phân tích và tạo migrations cho:
- `users`, `roles`, `user_roles`, `employees`, `departments` (tài khoản và quyền).
- `skill_submissions`, `skill_evidences` (nhân viên tự khai báo và chứng chỉ).
- `skill_reviews`, `employee_verified_skills`, `audit_logs` (Manager thẩm định, HR xác nhận, audit).
- `job_positions`, `position_skill_requirements`, `career_goals` (khung năng lực, Skill Gap, Roadmap).
- `courses`, `course_skill_mappings` (khóa học theo khoảng cách kỹ năng).

**Quy tắc bắt buộc:** dữ liệu nhân viên tự khai báo không được ghi trực tiếp đè lên `employee_verified_skills` trước khi HR xác nhận; tính Skill Gap và đề xuất dựa vào kỹ năng **đã xác nhận**.

## Lộ trình phát triển

Migration `09_career_roadmap.sql` thêm `career_roadmaps` theo cặp Employee/vị trí, `career_roadmap_steps` theo cặp lộ trình/kỹ năng và `career_roadmap_history` để ghi các lần đổi tiến độ. Khóa ngoại nối vị trí, kỹ năng, tài khoản và bước. Mỗi bước lưu tên và cấp mục tiêu lúc tạo, phần trăm học tập, phiên bản và thời điểm cập nhật.


## Minh chứng và danh mục học tập

- `10_skill_evidence.sql` thêm `skill_evidence`. Metadata và nội dung `MEDIUMBLOB` được ghi trong một câu lệnh InnoDB. Giới hạn ứng dụng 5 MiB mỗi file. Khóa ngoại tới nhân viên, kỹ năng và đề xuất tùy chọn. Giữ cột `evidence_url` hiện có.
- `11_course_catalog.sql` thêm `employee_current_positions` (mỗi Employee một vị trí hiện tại) và `skill_courses` (kỹ năng, cấp mục tiêu 1–5, tài liệu HTTPS tùy chọn, bật/tắt). Hai migration thêm bảng và quyền tối thiểu cho `skill_app`.
- Dashboard tính trực tiếp từ dữ liệu hiện có. Skill Gap tổng hợp theo các cặp nhân viên/vị trí mục tiêu đã lưu lộ trình, với khung năng lực hiện hành của vị trí hoạt động có yêu cầu. Tiến độ tổng hợp theo bước đã lưu. Hệ thống chưa có phòng ban nên Manager dùng phân công trực tiếp.
