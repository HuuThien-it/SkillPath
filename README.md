# SkillPath — Quản lý kỹ năng và hỗ trợ lộ trình phát triển năng lực

**Stack:** Angular 21 · Spring Boot 4 (Java 21) · MySQL 8 · IntelliJ IDEA · GitHub Desktop.

## Trạng thái theo giai đoạn

| Giai đoạn | Nội dung | Trạng thái |
| --- | --- | --- |
| 1 | MySQL + Spring Boot API + Angular | Đã được người dùng chạy thành công |
| 2 | Danh mục kỹ năng: thêm, sửa, xóa mềm, tìm kiếm, lọc | Đã chạy trên máy; còn cần làm khôi phục và kiểm thử đầy đủ |
| 3 | JWT + BCrypt + RBAC 4 vai trò + Angular Router | Admin được tạo trong MySQL; cần kiểm thử đủ 4 vai trò |
| 4 | Employee đề xuất kỹ năng Java 3/5 | Đã chạy, trạng thái `PENDING_MANAGER` trên giao diện |
| 5 | Phân công Manager, duyệt 2 bước, lịch sử xét duyệt | Đã bổ sung source; chờ chạy script SQL và kiểm thử |
| Tiếp theo | Phòng ban, upload file, Skill Gap, Career Roadmap | Chưa làm |

**Tài liệu nâng cấp Phase 3:** [`HUONG_DAN_PHASE3_DANG_NHAP.md`](HUONG_DAN_PHASE3_DANG_NHAP.md).

## Vai trò và quyền ở giai đoạn 3

| Vai trò | Đọc danh mục kỹ năng | Thêm/sửa/xóa mềm kỹ năng | Tạo và xem tài khoản |
| --- | --- | --- | --- |
| ADMIN | Có | Có | Có |
| HR | Có | Có | Không |
| MANAGER | Có | Không | Không |
| EMPLOYEE | Có | Không | Không |

> Chi tiết quyền giai đoạn 5 và quy trình phê duyệt được mô tả ở `HUONG_DAN_PHASE5_MANAGER_HR.md`; trạng thái nguồn mới chưa được kiểm thử trên máy.

## API

| Method | Đường dẫn | Yêu cầu |
| --- | --- | --- |
| GET | `/api/health` | Công khai để kiểm tra local |
| POST | `/api/auth/login` | Username + password, trả JWT |
| GET | `/api/auth/me` | JWT |
| GET | `/api/skills` | JWT, tất cả vai trò |
| POST/PUT/DELETE | `/api/skills`, `/api/skills/{id}` | JWT, ADMIN hoặc HR |
| GET/POST | `/api/users` | JWT, ADMIN |

## Quy ước và bảo mật

- Không commit mật khẩu, JWT, `.env`, `.idea`, `frontend/node_modules/`, `backend/target/`.
- JWT ký HS256, hạn sử dụng 2 giờ. Lưu trong `sessionStorage` chỉ phù hợp demo local; production cần cải tiến bảo mật và quản lý phiên.
- Không có mật khẩu Admin mặc định trong mã nguồn. Tài khoản Admin được tạo từ biến môi trường một lần, password được băm BCrypt.
- Backend chỉ bind `127.0.0.1` cho môi trường phát triển. Không mở cổng này lên Internet.
- DB hiện có được giữ nguyên, chỉ bổ sung bảng `user_accounts` qua `db/04_auth_users.sql`.
- Tài liệu đối chiếu ở `docs/SRS_TRACEABILITY.md`.

## GitHub

Chỉ commit những chức năng đã có mã nguồn. Nên sử dụng các commit riêng cho từng giai đoạn và ảnh kiểm thử không chứa thông tin bí mật.


## Điều hướng Angular Router (Phase 3.1)

- `/login`: đăng nhập JWT.
- `/dashboard`: tổng quan kỹ năng.
- `/skills`: tra cứu và quản lý kỹ năng.
- `/admin/users`: quản lý tài khoản (chỉ Admin).

Xem `HUONG_DAN_ROUTING_PHASE3_1.md` để cài đặt và kiểm thử.


## Giai đoạn 4 - Đề xuất kỹ năng cá nhân
- `/my-skills`: hồ sơ kỹ năng cá nhân (Employee) và gửi đề xuất ở trạng thái `PENDING_MANAGER`.
- `db/05_employee_skills.sql`: bảng `employee_skills`, `skill_update_requests`.
- Chưa triển khai phê duyệt Manager/HR hoặc upload chứng chỉ; xem `HUONG_DAN_PHASE4_HO_SO_KY_NANG.md`.

## Giai đoạn 5 — Quy trình Manager → HR (bản cập nhật cần kiểm thử)

- `/approvals`: Manager đánh giá đề xuất của Employee được phân công; HR xác nhận các đề xuất đã được Manager duyệt.
- `/admin/users`: Admin phân công một Manager trực tiếp cho mỗi Employee.
- `db/06_approval_workflow.sql`: bảng phân công và lịch sử quyết định; chỉ cấp quyền SQL tối thiểu.
- Khi HR xác nhận, hồ sơ `employee_skills` được tạo/cập nhật theo **cấp độ Manager đánh giá**, không phải cấp độ nhân viên tự khai báo.
- Hướng dẫn đầy đủ: [`HUONG_DAN_PHASE5_MANAGER_HR.md`](HUONG_DAN_PHASE5_MANAGER_HR.md).
- **Trạng thái**: mã nguồn đã được bổ sung và kiểm tra tĩnh; chờ build và kiểm thử thực tế trên máy người dùng. Chưa hỗ trợ cấu trúc phòng ban, email và upload file.
