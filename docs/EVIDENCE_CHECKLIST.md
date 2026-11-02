# Checklist minh chứng theo tiến độ

- [ ] MySQL Workbench: `skill_development_db` → `skills` (8 dữ liệu mẫu).
- [ ] Spring Boot: screenshot `/api/health` trả `UP / CONNECTED`.
- [ ] Spring Boot: screenshot `/api/skills` trả JSON từ MySQL.
- [ ] Angular: screenshot trang `localhost:4200` có dữ liệu thật.
- [ ] GitHub: README, thư mục backend/frontend/db/docs, commit khởi tạo.
- [ ] Các chức năng tiếp theo: commit riêng + bằng chứng test theo FR.

**Không coi FR-03/FR-15 hoàn thành chỉ vì UI hiển thị danh mục và đếm kỹ năng.**

## Bổ sung minh chứng Phase 2

- [ ] Ảnh `GET /api/skills/capabilities` trả `demoWritesEnabled=true` khi chạy local.
- [ ] Ảnh form thêm kỹ năng và bảng từ 8 → 9 kỹ năng.
- [ ] Ảnh xử lý mã kỹ năng trùng (`409 Conflict`).
- [ ] Ảnh chỉnh sửa kỹ năng và SQL xác nhận mô tả mới.
- [ ] Ảnh xóa mềm và SQL `active=0`.
- [ ] Ảnh GitHub commit cho giai đoạn 2.

## Bổ sung Phase 3

- [ ] `db/04_auth_users.sql` đã chạy thành công, bảng `user_accounts` tồn tại.
- [ ] Đăng nhập Admin thành công trên Angular (không chụp mật khẩu).
- [ ] Admin tạo tài khoản HR, Manager, Employee.
- [ ] Đăng nhập Manager/Employee không thấy nút quản trị kỹ năng.
- [ ] Kiểm thử HTTP 401 khi không có JWT; 403 khi Employee gửi PUT/POST.
- [ ] GitHub commit `feat(auth): add JWT login and role-based access control` và ảnh History.
- [ ] Không commit JWT_SECRET/ADMIN_PASSWORD hoặc mật khẩu DB và tránh chụp bảng password_hash.
