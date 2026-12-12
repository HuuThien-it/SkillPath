# Trung tâm công việc

Trang `/work-center` và API `GET /api/work-center` truy vấn trực tiếp dữ liệu nghiệp vụ. `ACTION` là công việc cần xử lý. `FOLLOW_UP` là công việc cần theo dõi. Bộ lọc nghiệp vụ và trạng thái áp dụng trước đếm và phân trang.

| Vai trò | Nguồn |
| --- | --- |
| ADMIN | Lượt giao thất bại cần đối soát và cấu hình messaging. |
| HR | Hàng chờ kỹ năng/minh chứng, chu kỳ còn việc, đề xuất còn hiệu lực và vai trò thiếu suất. |
| Manager | Kỹ năng/minh chứng và thành viên chu kỳ trong phạm vi quản lý, đề xuất do chính Manager tạo còn hiệu lực. |
| Employee | Yêu cầu bổ sung minh chứng của mình, phân công còn hiệu lực, bước lộ trình chưa cập nhật dù kỹ năng chính thức đã đạt đích. |

Đánh dấu thông báo đã đọc chỉ cập nhật thời điểm đọc. Sửa trạng thái nghiệp vụ nguồn làm thay đổi kết quả Work Center trên lần tải tiếp theo. Mỗi truy vấn dùng dữ liệu phân quyền hiện hành, gồm `manager_employee_scope`.

ADMIN xem `GET /api/work-center/messaging` để đối soát số lượt đang chờ, lỗi phát, email đang chờ, lượt lỗi hoặc không xác định và tuổi của lượt chờ lâu nhất. Các số liệu đến từ MySQL. Độ sâu DLQ cần xem riêng trên broker QA hoặc công cụ giám sát của hệ thống.


## Tiếp nhận nhân viên

ADMIN lọc theo nghiệp vụ **Tiếp nhận nhân viên** hoặc tìm theo họ tên và username. Mỗi Employee hoạt động xuất hiện một lần nếu thiếu phòng ban hoặc thiếu quan hệ quản lý có hiệu lực. Liên kết mang `employeeId` và mở đúng hồ sơ. Work Center đọc từ tài khoản và `manager_employee_scope` mỗi lần tải, kể cả khi có người thay đổi phòng ban hoặc khóa Manager.
