# SkillPath — Hệ thống quản lý kỹ năng nhân viên và hỗ trợ lộ trình phát triển năng lực

Starter **Angular 21 + Spring Boot 4.0.9 (Java 21) + MySQL 8.0 (Workbench)**, chạy trên Windows với IntelliJ IDEA.

> GIAI ĐOẠN 1: chỉ có API danh mục kỹ năng (GET) và Angular tra cứu kỹ năng lấy dữ liệu thật từ MySQL. Chưa có login, JWT, người dùng, đánh giá, Skill Gap hay Roadmap. Không dùng bản này trong production.

## Hướng dẫn chạy

Đọc **[HUONG_DAN_TUNG_BUOC.md](HUONG_DAN_TUNG_BUOC.md)**. Mỗi bước có đường dẫn/menu cụ thể cho MySQL Workbench và IntelliJ.

1. MySQL Workbench: chạy `db/01_init.sql`, kiểm tra có 8 kỹ năng.
2. MySQL Workbench: chạy `db/02_create_app_user.sql` sau khi đặt mật khẩu riêng cho user `skill_app`.
3. IntelliJ IDEA: Open thư mục gốc, link Maven từ `backend/pom.xml`, chọn JDK 21.
4. Cấu hình **environment variables** `DB_USERNAME` / `DB_PASSWORD` (không viết password vào file và không đẩy GitHub).
5. Chạy main class `com.skilldevelopment.SkillDevelopmentApplication`.
6. Kiểm tra `http://localhost:8080/api/health` và `/api/skills`.
7. Terminal trong IntelliJ: `cd frontend`, `npm install`, `npm start`.
8. Mở `http://localhost:4200`.

**API (giai đoạn 1)**

| URL | Method | Mục đích |
|---|---|---|
| `/api/health` | GET | Kiểm tra MySQL từ Spring Boot (SELECT 1) |
| `/api/skills` | GET | Đọc các kỹ năng còn hoạt động, sắp xếp theo tên |

## Cấu trúc

- `backend/`: ứng dụng Spring Boot REST, Spring Data JPA, MySQL Connector/J.
- `frontend/`: Angular standalone, HttpClient, filter kỹ năng.
- `db/`: script MySQL 8.0 tạo dữ liệu mẫu và user read-only.
- `docs/`: bảng đối chiếu FR trong SRS và minh chứng chấm điểm.

## Hướng triển khai theo SRS

- Phase 2: FR-01/02, xác thực JWT, bcrypt, RBAC (Admin, HR, Manager, Employee).
- Phase 3: FR-03/05/06, hồ sơ kỹ năng và chứng chỉ/minh chứng.
- Phase 4: FR-07/08/09, Manager đánh giá → HR xác nhận → nhật ký.
- Phase 5: FR-10/11/12, khung năng lực vị trí, Skill Gap, Roadmap.
- Phase 6: FR-14/15, tìm nhân viên và Dashboard; các phần nâng cao sau đó.

**Quy tắc nghiệp vụ SRS:** kỹ năng được nhân viên khai báo không được dùng như kỹ năng đã xác nhận cho các báo cáo/Skill Gap trước khi Manager và HR duyệt.

## GitHub

Push nguyên thư mục project (không push dữ liệu production hay mật khẩu) theo hướng dẫn ở `HUONG_DAN_TUNG_BUOC.md`. Các commit phải phản ánh tính năng **đã thực hiện**, không phải tính năng dự kiến.
