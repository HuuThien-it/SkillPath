# Ma trận truy vết yêu cầu SkillPath

Nguồn chính là bản SRS đầy đủ. Mini SRS, đặc tả Use Case và tiêu chí chấp nhận bổ sung chi tiết. Phần chuẩn hóa của bản đầy đủ dùng FR-18 cho yêu cầu truy vết từ FR-17 và có chênh lệch về mức ưu tiên hoặc SHALL/SHOULD. Dòng tương ứng giữ cả hai mã. Chốt các chênh lệch trước khi nghiệm thu các yêu cầu liên quan.

| Requirement ID | Tên yêu cầu | Use Case | Backend | Frontend | Database | Test coverage | Trạng thái | Evidence |
|---|---|---|---|---|---|---|---|---|
| FR-01 | Quản lý tài khoản | UC-01, UC-15, UC-18 | Auth, PasswordResetController, UserAdmin | Login, Quên mật khẩu, Users | user_accounts, user_profiles, password_reset_requests | Đăng nhập, khóa/mở khóa, OTP dùng một lần, giới hạn thử và thu hồi JWT sau khi đổi mật khẩu | PARTIAL | PasswordResetIntegrationTest và scripts/test-password-reset-browser-qa.mjs. Telex Windows trên Edge với API giả lập đã qua. Google Login và Gmail SMTP/OTP đã được người dùng xác nhận hoạt động thực tế trên local (kiểm thử thủ công; chưa kèm log E2E tự động); hai luồng này không chạy lại trong đợt QA HR V2. Vẫn cần đối chiếu SRS đầy đủ, Mini SRS và tiêu chí chấp nhận gốc. Còn thiếu sửa thông tin tài khoản. |
| FR-02 | Phân quyền theo vai trò | UC-16 | JWT, RBAC | Guards | user_accounts.role | API 401/403, route Admin | PARTIAL | Gán vai trò khi tạo, thiếu đổi vai trò và phạm vi phòng ban |
| FR-03 | Danh mục kỹ năng | UC-13 | SkillService, SkillWriteController | Skills | skills | Build, đọc 8 kỹ năng qua UI | PARTIAL | Cần kiểm thử CRUD dưới vai trò HR và vòng đời kỹ năng |
| FR-04 | Loại và cấp độ kỹ năng | UC-13, UC-14 | Enum, cấp 1–5 | Lựa chọn cố định | CHECK | API cấp 6 trả 400 | PARTIAL | Thiếu cấu hình của HR |
| FR-05 | Cập nhật kỹ năng cá nhân | UC-02, UC-03 | MySkillController | My Skills | skill_update_requests | UI gửi Java/Git, API validation | PARTIAL | Đã xác minh luồng mẫu. Cần regression tự động |
| FR-06 | Tải tệp minh chứng | UC-04 | Liên kết URL | Nhập URL | evidence_url | NOT RUN | TODO | Thiếu upload, lưu tệp và kiểm soát truy cập tệp |
| FR-07 | Manager đánh giá | UC-05, UC-06 | ApprovalController | Approvals | assignments, reviews | UI duyệt/từ chối, API trả 409 khi xử lý lại | PARTIAL | Dùng phân công trực tiếp, thiếu phạm vi phòng ban |
| FR-08 | HR xác nhận | UC-06 | ApprovalController | Approvals | employee_skills | UI HR xác nhận Java 4/5 và từ chối Spring Boot | PARTIAL | Thiếu thông báo và kiểm thử tự động |
| FR-09 | Lịch sử thay đổi | UC-17 | ApprovalController, MySkillController | Lịch sử đề xuất | skill_request_reviews | QA quan sát 2 bước | PARTIAL | Thiếu dữ liệu trước/sau đầy đủ, audit đổi quyền và xác minh lưu 2 năm |
| FR-10 | Skill Gap | UC-08, UC-14 | — | — | — | NOT RUN | TODO | Phụ thuộc khung năng lực vị trí và hồ sơ đã xác nhận |
| FR-11 | Career Roadmap | UC-07 | — | — | — | NOT RUN | TODO | Phụ thuộc hồ sơ vị trí, Skill Gap và bước phát triển |
| FR-12 | Gợi ý khóa học | UC-09 | — | — | — | NOT RUN | TODO | Phụ thuộc dữ liệu khóa học và Skill Gap |
| FR-13 | Gợi ý vị trí | UC-10 | — | — | — | NOT RUN | TODO | Bản chuẩn hóa định nghĩa ngưỡng khớp 70% |
| FR-14 | Tìm kiếm nhân sự | UC-11 | — | — | — | NOT RUN | TODO | Phụ thuộc phạm vi phòng ban, chứng chỉ và dự án |
| FR-15 | Dashboard năng lực | UC-12 | Danh mục kỹ năng | Dashboard | skills | Dashboard hiện tại mở được với 4 vai trò | PARTIAL | Đếm 8 kỹ năng; thiếu số liệu Skill Gap, tiến độ và phạm vi quản lý |
| FR-16 | Email thông báo | UC-06 và sự kiện hệ thống | — | — | — | NOT RUN | TODO | Phần chuẩn hóa yêu cầu gửi trong 5 phút |
| FR-17 / FR-18 | Hồ sơ nhiều kỹ năng và cấp độ | UC-02, UC-03 | MySkillController | My Skills | Cặp employee/skill duy nhất | UI một kỹ năng xác nhận | PARTIAL | Cần QA nhiều kỹ năng chính thức và xác nhận mã yêu cầu |
| NFR-01 | Quyền truy cập dữ liệu | UC-15, UC-16 | RBAC và quyền sở hữu | Guards | assignments | API 401/403 | PARTIAL | Cần test cô lập giữa Employee và giữa Manager |
| NFR-02 | Bảo vệ dữ liệu | Toàn hệ thống | BCrypt, JWT | — | MySQL QA | Audit tĩnh | PARTIAL | Thiếu xác minh AES-256 khi lưu và TLS 1.3 khi truyền |
| NFR-03 | Hiệu năng | UC-08, UC-11, UC-12 | — | — | — | NOT RUN | TODO | Cần đo với 100 người dùng đồng thời và 1.000 hồ sơ |
| NFR-04 | Responsive từ 360 px | Giao diện web | — | CSS responsive | — | UI điều hướng Employee tại 360 px | PARTIAL | Cần kiểm tra viewport và điều hướng các vai trò |
| NFR-05 | Thời hạn thông báo | Sự kiện hệ thống | — | — | — | NOT RUN | TODO | Theo dõi cùng FR-16 |
| NFR-06 (Mini SRS) | Truy vết | UC-17 | Nhật ký xét duyệt | Lịch sử đề xuất | skill_request_reviews | Kiểm tra luồng mẫu | PARTIAL | Đối chiếu C-09 và FR-09 của SRS đầy đủ |
