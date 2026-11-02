-- Chạy trong MySQL Workbench với tài khoản root/admin sau khi hoàn tất Phase 1.
-- Chỉ cấp quyền cho bảng skills, KHÔNG cấp DELETE vì ứng dụng dùng xóa mềm (active=0).
-- Nếu user skill_app tồn tại rồi thì không cần tạo lại hoặc đổi mật khẩu.
GRANT SELECT, INSERT, UPDATE ON skill_development_db.skills TO 'skill_app'@'localhost';
SHOW GRANTS FOR 'skill_app'@'localhost';
