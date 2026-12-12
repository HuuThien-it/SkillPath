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

## Cập nhật EMPLOYEE V2

| Yêu cầu | Backend và dữ liệu | Angular và phạm vi |
|---|---|---|
| FR-05–09, FR-17/18 | `MySkillController`, `EvidenceController`, `employee_skills`, `skill_evidence`, `skill_request_reviews` | `/my-skills`, `/evidence`. Hồ sơ chính thức, bộ lọc, tự đánh giá, minh chứng, quyết định và nhận xét hai cấp. |
| FR-10–12 | `PositionService`, `RoadmapService`, `CourseController`, danh mục khóa học HR | `/positions`, `/roadmap`. Gap hiện hành, snapshot có phiên bản, lịch sử và gợi ý theo kỹ năng mục tiêu. |
| FR-13 | `GET /api/positions/recommendations`. Ngưỡng 70% theo yêu cầu IREB, đối chiếu SRS đầy đủ và Mini SRS | `/job-recommendations`. Xếp hạng, giải thích theo yêu cầu kỹ năng và liên kết phân tích hoặc tạo lộ trình. |
| FR-14, C-03 | Migration 18, API dự án cá nhân và hồ sơ nhân viên theo phạm vi | `/projects`, `/profile`, hồ sơ HR và Manager hiện hữu. HR lọc theo từ khóa dự án. |
| FR-15 | `GET /api/my/dashboard` tổng hợp dữ liệu MySQL của người đăng nhập | `/dashboard`. Phân bố cấp kỹ năng, hàng chờ, lý do từ chối, minh chứng, vị trí, Gap và lộ trình. |

Xem `TEST_REPORT.md` để đối chiếu từng bước xác minh và `SRS_TRACEABILITY.md` để xem diễn giải công thức cùng khoảng trống SRS.

## Trạng thái hiện hành của SRS Completion

| Yêu cầu | Phân loại | Triển khai và giới hạn |
| --- | --- | --- |
| FR-01 · UC-01/15/18 | IMPLEMENTED | Tài khoản, đổi thông tin, trạng thái, phân quyền, JWT, đăng nhập và khôi phục mật khẩu. Google/SMTP thực tế đã được chủ dự án xác minh trước đợt này. |
| FR-02 · UC-16 · C-03 | IMPLEMENTED | RBAC backend, ownership và phân công có hiệu lực. Quyền Hội đồng và Ban Giám đốc được theo dõi ở các dòng mâu thuẫn bên dưới. |
| FR-03 · UC-13 | IMPLEMENTED | CRUD danh mục, mã, trạng thái hoạt động và ngừng hoạt động bằng xóa mềm. |
| FR-04 · UC-13/14 | IMPLEMENTED | HR cấu hình mô tả cấp 1–5 và hai mã loại. Dữ liệu Skill Gap, khung năng lực và snapshot giữ cùng mã cấp. |
| FR-05 · UC-02/03 | IMPLEMENTED | Employee tạo đề xuất của mình, xem cấp và lịch sử, kiểm tra đề xuất đang mở và ownership. |
| FR-06 · UC-04 | IMPLEMENTED | Tệp chứng chỉ/minh chứng, validation kích thước/định dạng, liên kết an toàn và tải theo quyền. |
| FR-07 · UC-05/06 | IMPLEMENTED | Manager đúng phạm vi có thể duyệt, từ chối hoặc yêu cầu bổ sung. Chu kỳ hỗ trợ ghi đánh giá có kỹ năng và cấp độ. |
| FR-08 · UC-06 · AC-07 | IMPLEMENTED | HR quyết định ở bước HR. Xác nhận cập nhật cấp chính thức. Yêu cầu bổ sung và từ chối có lý do. |
| FR-09 · UC-17 · C-09 | PARTIAL | Lịch sử append-only cho xét duyệt và bổ sung. Đã có audit Admin, Roadmap và taxonomy. Dự án chưa giữ mọi lần sửa, audit trước/sau chưa bao phủ toàn bộ thao tác. |
| FR-10 · UC-08/14 | IMPLEMENTED | Hồ sơ chính thức, khung năng lực, phân tích chênh lệch và loại trừ cấp chờ xét. |
| FR-11 · UC-07 | IMPLEMENTED | Roadmap từ Skill Gap, tiến độ có phiên bản, snapshot và lịch sử. |
| FR-12 · UC-09 | IMPLEMENTED | Gợi ý khóa học theo kỹ năng thiếu, danh mục do HR quản lý. |
| FR-13 · UC-10 | IMPLEMENTED | Ngưỡng 70% và phương pháp tính hiện hành. FR-16 dùng cùng ngưỡng khi phát hiện vị trí phù hợp. |
| FR-14 · UC-11 | IMPLEMENTED | HR và Manager dùng chung bộ lọc kết hợp có phân trang, CSV và lưu tiêu chí theo chủ sở hữu. |
| FR-15 · UC-12 | IMPLEMENTED | Dashboard theo vai trò dùng số liệu thật về kỹ năng, Gap và Roadmap. Dashboard Employee, HR và Manager có số đề xuất chờ bổ sung theo phạm vi hiện hành. |
| FR-16 | IMPLEMENTED | Outbox, kiểm tra người nhận hiện tại, Gmail SMTP opt-in, retry, khóa worker, trạng thái và lịch sử lỗi. Phạm vi SLA xem NFR-05. |
| FR-17/18 · UC-02/03 | IMPLEMENTED | Hồ sơ nhiều kỹ năng có cấp độc lập, giữ cả hai mã truy vết. |
| BR-07 · C-06 | PARTIAL | Tạo chu kỳ, chốt phạm vi, tiến độ, người chưa hoàn thành, lịch sử và nhắc 7 ngày. Quy tắc tự khởi tạo đợt theo mốc 6 tháng, dự án, chứng chỉ cần chốt. |
| Lịch sử phiên bản dự án | MISSING | Đang lưu bản ghi hiện tại và số phiên bản. Chưa có nhật ký nội dung trước/sau mỗi lần thay đổi. |
| Hội đồng · BR-04/09/10 | CONFLICTING REQUIREMENTS | Quyền kết thúc xét duyệt và thành phần Hội đồng thiếu quy tắc thống nhất. Giữ HR theo AC-07. |
| Quyền Admin tạo chu kỳ | CONFLICTING REQUIREMENTS | Glossary có hai mô tả HR thiết lập và Admin có thể khởi tạo. HR là vai trò hiện được cấp quyền tạo. |
| Chứng chỉ độc lập | CONFLICTING REQUIREMENTS | Quy tắc phê duyệt chứng chỉ chung có trong glossary và BR-01. UC-04/06 không định nghĩa luồng độc lập. |
| Vai trò Ban Giám đốc ở UC-11 | CONFLICTING REQUIREMENTS | IREB nhắc vai trò này, trong khi danh mục actor và UC-11 chỉ cấp HR/Manager cho tìm kiếm. |
| NFR-01 | IMPLEMENTED | Kiểm tra 401/403, quyền sở hữu, scope Manager và quyền khi đọc lại tiêu chí đã lưu. |
| NFR-02 | DEFERRED NFR | Xác minh TLS 1.3 và mã hóa khi lưu trên môi trường triển khai. |
| NFR-03 | DEFERRED NFR | Chưa đo 100 người dùng đồng thời, tập 1.000 hồ sơ và ngưỡng thời gian phản hồi. |
| NFR-04 | PARTIAL | Có xác minh responsive trên Edge, screen reader và nghiệm thu đầy đủ thuộc Final QA. |
| NFR-05 | DEFERRED NFR | QA cục bộ kiểm tra delivery, retry và concurrency. SLA 5 phút trong môi trường triển khai chưa được nghiệm thu. |
| NFR-06 | PARTIAL | Kiểm tra có dấu vết và giữ bản ghi khi nâng cấp. Thời hạn hai năm chưa được xác minh dài hạn. |

### Use Case, tiêu chí và quy tắc nghiệp vụ

| Mã nguồn | Phân loại | Căn cứ thực thi |
| --- | --- | --- |
| UC-01 · AC-01 | IMPLEMENTED | Đăng nhập, JWT và lỗi thông tin xác thực. |
| UC-02 · AC-02 · C-05 | IMPLEMENTED | Hồ sơ cá nhân có nhiều kỹ năng, cấp chính thức và minh chứng theo quyền. |
| UC-03 · C-04 · BR-01/12 | IMPLEMENTED | Gửi đề xuất chờ duyệt. Đề xuất cần bổ sung có thể gửi lại. Đề xuất bị từ chối có thể được dùng để điền trước và chỉnh thành đề xuất mới. |
| UC-04 · AC-03/04 · C-07 · BR-11 | IMPLEMENTED | PDF/JPG/PNG tối đa 5 MiB, đọc được, gắn đúng kỹ năng và quyền. |
| UC-05/06 · AC-05/06/07 · BR-04/09/10 | IMPLEMENTED | Manager thẩm định và HR xác nhận chính thức theo AC-07. Quyền Hội đồng và quyết định ở bước Manager xem hàng mâu thuẫn. |
| UC-07 · AC-09 | IMPLEMENTED | Roadmap theo khung năng lực có snapshot, bước, tiến độ và gợi ý khóa học. |
| UC-08 · AC-08 · BR-13 | IMPLEMENTED | Skill Gap và tìm kiếm sử dụng cấp chính thức. |
| UC-09 · AC-10 | IMPLEMENTED | Gợi ý khóa học theo kỹ năng và cấp cần cải thiện. |
| UC-10 | IMPLEMENTED | Gợi ý vị trí theo tỷ lệ chưa làm tròn với ngưỡng 70%. |
| UC-11 · AC-11/12 · C-03 | IMPLEMENTED | Lọc kết hợp, thứ tự ổn định, giới hạn phạm vi Manager, CSV và bộ lọc đã lưu. |
| UC-12 · AC-13 | IMPLEMENTED | Tổng hợp theo phòng ban, tiến độ, Skill Gap và trạng thái đề xuất. |
| UC-13 | PARTIAL | Danh mục hỗ trợ CRUD và HR chỉnh mô tả cấp. Phần thêm/xóa cấp xung đột với các mô tả 1–5 của UC-14 và IREB FR-05. |
| UC-14 | IMPLEMENTED | HR quản lý vị trí và yêu cầu theo kỹ năng cùng cấp 1–5. |
| UC-15/16/18 | IMPLEMENTED | Admin quản lý tài khoản, trạng thái, phòng ban và vai trò. |
| UC-17 · AC-14 · C-09 | PARTIAL | Lịch sử xét duyệt, cấp, người thực hiện và thời gian. Độ phủ dữ liệu trước/sau và lưu giữ dài hạn theo FR-09. |
| AC-15 | IMPLEMENTED | Outbox gửi sau commit và lưu kết quả. Kiểm thử SLA môi trường triển khai theo NFR-05. |
| C-01/02 | IMPLEMENTED | Phạm vi nghiệp vụ giai đoạn đầu và nền tảng web theo SRS. |
| C-06 · BR-07 | PARTIAL | Chu kỳ thủ công theo phòng ban và nhắc hạn. Quy tắc tự tạo và tiêu chí hoàn tất đầy đủ cần chốt. |
| C-08 | DEFERRED NFR | Chưa nghiệm thu độ trễ dưới tải cho People Search, Dashboard và Skill Gap. |


## Đối chiếu Full System Audit

| Yêu cầu | Trạng thái | Bằng chứng và điều kiện |
| --- | --- | --- |
| FR-05/07, UC-03/05 | IMPLEMENTED | Đề xuất chờ có thể chuyển giao. Scope đọc/ghi dùng quan hệ hiện hành. |
| FR-09, UC-17, C-09 | PARTIAL | Migration 28 ghi lịch sử đóng proposal mới. Chưa xác nhận retention hai năm và toàn bộ audit trước/sau. |
| FR-13, UC-10 | IMPLEMENTED | Giữ tỷ lệ yêu cầu đạt và ngưỡng 70% trước làm tròn. |
| FR-14, UC-11 | PARTIAL | Tìm tên/username phía máy chủ trên các màn hình đã chuẩn hóa. Xét duyệt và tài khoản vẫn cần đối chiếu tìm kiếm không dấu nhất quán. |
| FR-16, NFR-05 | PARTIAL | RabbitMQ và SMTP capture trong QA. Gmail nghiệp vụ và SLA vận hành cần nghiệm thu. |
| Assessment | CONFLICTING | Quy tắc hiện tại dùng ít nhất một đánh giá. Cần xác định tiêu chí hoàn thành trước khi mở rộng. |
| NFR-01/03 | PARTIAL | RBAC, schema QA và benchmark local có bằng chứng. Cần kiểm thử hạ tầng thật. |

Xem [báo cáo kiểm thử](TEST_REPORT.md) và [phân loại khoảng trống](FULL_SYSTEM_AUDIT.md).
