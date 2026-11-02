# Dự kiến mở rộng CSDL theo SRS — chưa tạo ở phase 1

Bảng `skills` là bảng duy nhất trong script chạy ở phase 1. Không nên vội thêm các bảng giả khi chưa có API tương ứng.

Khi triển khai đủ SRS sẽ phân tích và tạo migrations cho:
- `users`, `roles`, `user_roles`, `employees`, `departments` (tài khoản và quyền).
- `skill_submissions`, `skill_evidences` (nhân viên tự khai báo và chứng chỉ).
- `skill_reviews`, `employee_verified_skills`, `audit_logs` (Manager thẩm định, HR xác nhận, audit).
- `job_positions`, `position_skill_requirements`, `career_goals` (khung năng lực, Skill Gap, Roadmap).
- `courses`, `course_skill_mappings` (khóa học theo khoảng cách kỹ năng).

**Quy tắc bắt buộc:** dữ liệu nhân viên tự khai báo không được ghi trực tiếp đè lên `employee_verified_skills` trước khi HR xác nhận; tính Skill Gap và đề xuất dựa vào kỹ năng **đã xác nhận**.
