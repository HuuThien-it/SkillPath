# Kiểm tra và sửa seed taxonomy sau migration 23

Migration 23 dùng UTF-8 và tạo bảng `utf8mb4_unicode_ci`. Mô tả mặc định là chuỗi rỗng theo thiết kế ban đầu. Với Windows PowerShell 5.1, chuyển chuỗi SQL qua pipe vào chương trình native bằng `$OutputEncoding` mặc định ASCII làm mất ký tự ngoài ASCII. Trong MySQL QA, cùng nhãn `Cấp 1` từ tệp migration đã đến MySQL thành `C?p 1`, với hex `433F702031` thay cho `43E1BAA5702031`. JDBC hiện dùng UTF-8. Spring Boot gửi JSON và Angular hiển thị giá trị nhận được từ cơ sở dữ liệu.

Kiểm tra dữ liệu thực tế bằng truy vấn chỉ đọc trên đúng instance cần xem xét.

```sql
SELECT code, label, HEX(label), description
FROM skill_taxonomy_descriptions
ORDER BY code;
```

Script tùy chọn [skill_taxonomy_seed.sql](../db/repairs/skill_taxonomy_seed.sql) chỉ đủ điều kiện với seed byte-khớp từ migration 23. Script nhận chính xác nhãn dạng thay ký tự Việt bằng dấu hỏi. Với cấp 1–5, script cũng nhận seed nguyên vẹn còn mô tả rỗng để điền tên và mô tả chuẩn V3.1. Bất kỳ lịch sử chỉnh sửa HR nào, mô tả khác rỗng hoặc nhãn ngoài mẫu đủ điều kiện đều loại bản ghi khỏi bản sửa. Các tên cấp và mô tả V3.1 là mặc định đề xuất của module. HR tiếp tục sửa qua Danh mục kỹ năng.

Chạy từ thư mục gốc worktree với MySQL client và tài khoản được chủ dự án cho phép. Thay `YOUR_HOST`, `YOUR_PORT` và `SCHEMA_OWNER` bằng thông tin của instance đã kiểm tra. Lệnh đầu chỉ hiển thị nhãn hiện tại, nhãn/mô tả dự kiến và số dòng đã thay đổi bằng 0.

```powershell
mysql.exe --host=YOUR_HOST --port=YOUR_PORT --user=SCHEMA_OWNER --password --default-character-set=utf8mb4 --database=skill_development_db --execute="source db/repairs/skill_taxonomy_seed.sql"
```

Sau khi duyệt kết quả preview, chủ dự án có thể áp dụng từ cùng thư mục. `--init-command` đặt cờ áp dụng trong phiên nguồn SQL. Kiểm tra `utf8_input_ok = 1`, số dòng thay đổi và mở lại Hướng dẫn cấp độ.

```powershell
mysql.exe --host=YOUR_HOST --port=YOUR_PORT --user=SCHEMA_OWNER --password --default-character-set=utf8mb4 --database=skill_development_db --init-command="SET @skill_taxonomy_apply=1" --execute="source db/repairs/skill_taxonomy_seed.sql"
```

Dùng lệnh `source` với client `utf8mb4` cho các lần chạy migration trên Windows. Cách này để MySQL client đọc tệp trực tiếp. Trong QA, script được kiểm tra với preview, áp dụng nhiều lần, nhãn đã có lịch sử HR và round-trip MySQL → JDBC → JSON → Angular. Dữ liệu chính chỉ thay đổi khi chủ dự án chủ động chạy lệnh áp dụng.
