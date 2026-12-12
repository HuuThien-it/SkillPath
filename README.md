# SkillPath

SkillPath quản lý kỹ năng nhân viên và hỗ trợ xây dựng lộ trình phát triển năng lực. Bản hiện tại có đăng nhập theo vai trò, danh mục kỹ năng, phân công Manager, đề xuất của Employee và xét duyệt qua Manager rồi HR. Dashboard hiện thống kê danh mục. Xem [ma trận truy vết](docs/REQUIREMENTS_TRACEABILITY.md) và [backlog](docs/ROADMAP.md) để biết phạm vi còn lại.

## Kiến trúc

Angular cung cấp giao diện và gửi yêu cầu tới API Spring Boot. Backend xác thực JWT, phân quyền theo vai trò và dùng JPA để đọc/ghi MySQL. Các script SQL được áp dụng tuần tự. JPA kiểm tra schema khi khởi động. HR xác nhận thì mức Manager đánh giá mới được ghi vào hồ sơ chính thức.

## Chạy local

Cần JDK 21 trở lên, Maven, Node.js tương thích Angular 21 (đã kiểm tra Node 24), npm và MySQL 8.

1. Tạo instance MySQL phát triển hoặc QA riêng. Chạy lần lượt các tệp trong `db/` từ `01_init.sql` đến `28_staffing_proposal_closure_history.sql` bằng tài khoản cài đặt. Thay giá trị mẫu trong script tạo user bằng mật khẩu local và giữ giá trị đó ngoài Git.
   Trên Windows PowerShell 5.1, dùng MySQL client `--default-character-set=utf8mb4` và lệnh `source` để đọc trực tiếp tệp SQL. Xem [kiểm tra và sửa seed taxonomy](docs/SKILL_TAXONOMY_REPAIR.md).
2. Đặt `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (ít nhất 32 byte UTF-8) trong môi trường của tiến trình backend. Nếu dùng cổng MySQL riêng, đặt `DB_HOST` và `DB_PORT`. Để tạo Admin lần đầu, đặt `SKILL_SEED_ADMIN_ENABLED=true`, `SKILL_SEED_ADMIN_USERNAME` và `SKILL_SEED_ADMIN_PASSWORD`. Tắt seed sau khi tạo tài khoản.
3. Từ `backend/`, chạy `mvn spring-boot:run`. Kiểm tra `http://127.0.0.1:8080/api/health`.
4. Từ `frontend/`, chạy `npm ci` và `npm start`, rồi mở `http://localhost:4200`. Angular dùng proxy local để gọi API. Xem thêm [hướng dẫn từng bước](HUONG_DAN_TUNG_BUOC.md).

## Kiểm thử

Chạy `mvn -B verify` trong backend và `npm run build` trong frontend. Xem [báo cáo QA](docs/TEST_REPORT.md), gồm cách chạy lại kiểm tra gửi đồng thời trên MySQL QA. Chỉ sử dụng tài khoản và dữ liệu mẫu dành riêng cho QA.
Với database SkillPath đã có schema giai đoạn 6, áp dụng `db/07_account_status.sql` một lần trước khi khởi động backend mới. Khóa tài khoản thu hồi phiên hiện tại. Sau khi mở khóa, người dùng đăng nhập lại để nhận phiên mới.


## SkillPath V3.2.1

- [Trung tâm công việc](docs/WORK_CENTER.md) và [Trung tâm thông báo](docs/NOTIFICATION_CENTER.md)
- [RabbitMQ và giao thông báo](docs/RABBITMQ_MESSAGING.md) và [Email HTML](docs/EMAIL_TEMPLATES.md)
- [Trung tâm đề xuất nhân sự và nâng cấp](docs/STAFFING_PROPOSALS.md)

Môi trường mới chạy migration 01–28 theo thứ tự. Cơ sở dữ liệu ở migration 24 chạy 25–28. Schema ở migration 27 chỉ cần migration 28. Bật RabbitMQ và email nghiệp vụ bằng các biến riêng trong môi trường triển khai hoặc QA.


ADMIN có thể mở [hướng dẫn tiếp nhận nhân viên](docs/ADMIN_ONBOARDING.md) để dùng combobox, xếp phòng và theo dõi các hồ sơ chưa hoàn tất phân công.


Xem [kiểm kê](docs/FUNCTION_INVENTORY.md), [luồng nghiệp vụ](docs/BUSINESS_WORKFLOWS.md), [kết quả audit](docs/FULL_SYSTEM_AUDIT.md) và [kịch bản UAT](docs/UAT_GUIDE.md).
