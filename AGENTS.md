# Quy tắc phát triển SkillPath

- Dùng bản SRS đầy đủ làm nguồn nghiệp vụ chính và dẫn FR/UC trong thay đổi. Ghi chênh lệch với Mini SRS và tiêu chí chấp nhận trước khi triển khai phần bị ảnh hưởng.
- Kiểm thử API, DB và trình duyệt với dữ liệu QA riêng. Ghi PASS, FAIL, SKIP, BLOCKED hoặc NOT RUN theo từng kiểm tra.
- Khi chỉnh luồng xét duyệt, xác minh quyền và trạng thái trên backend, giao dịch MySQL và dữ liệu hồ sơ sau HR xác nhận.
- Chạy production build và git diff --check. Kiểm tra tệp đang theo dõi cùng lịch sử trước khi push. Giữ cấu hình IntelliJ máy cá nhân, bí mật và tài liệu riêng tư ngoài Git.
- Dùng nhánh công việc và Conventional Commits. PR cần mô tả phạm vi, kết quả test và hạn chế. Chỉ merge vào main sau khi người dùng duyệt. Tránh force-push hoặc xóa thay đổi của người dùng.
