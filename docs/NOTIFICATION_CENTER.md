# Trung tâm thông báo

`/notifications` cung cấp danh sách có phân trang máy chủ, lọc theo loại/chưa đọc, đọc từng mục và đọc tất cả. Chuông header tải số chưa đọc khoảng 30 giây. Luồng polling giải phóng khi shell bị hủy. Danh sách và xử lý trạng thái đọc lấy chủ sở hữu từ JWT.

Outbox lưu một dòng cho mỗi event key và người nhận. Bảng `in_app_notifications` giữ thời điểm tạo và đọc, có khóa duy nhất theo event đã san sẻ tới người nhận. Consumer chèn thông báo và cập nhật trạng thái giao cùng giao dịch MySQL. Thông báo mất quyền bị loại khỏi danh sách lẫn bộ đếm. Nội dung dùng tiêu đề cố định theo loại và mã tài nguyên nội bộ. Trang đích áp dụng quyền riêng của module.

Các luồng gồm xét duyệt kỹ năng, minh chứng, phân công và nhắc đánh giá, gợi ý vị trí, đề xuất Staffing, và vòng đời phân công. HR nhận sự kiện theo quyền HR toàn doanh nghiệp hiện tại. Manager chỉ nhận theo quan hệ quản lý đang có hiệu lực. Mục danh sách cân nhắc chỉ đến Manager của đề xuất phù hợp. Thay đổi Manager, đổi phòng ban và thu hồi phiên báo riêng cho tài khoản bị ảnh hưởng trong ứng dụng.


Khi đổi Manager, Employee nhận thông báo cá nhân. Manager mới và Manager cũ nhận thông báo tổng quát về danh sách quản lý và có thể mở danh sách theo quyền hiện hành. Thông báo của Manager không chứa định danh Employee bị chuyển. Lưu lại cùng Manager trả phân công hiện có trước bước ghi audit và Outbox. Các sự kiện này dùng kênh trong ứng dụng.
