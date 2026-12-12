# Hướng dẫn UAT và demo SkillPath

Dùng dữ liệu QA hoặc tài khoản demo mới do chủ dự án kiểm soát. Để chạy tự động, xem danh sách script trong [báo cáo QA](TEST_REPORT.md). Chuẩn bị bốn vai trò, phòng QA, Manager hợp lệ, Employee mới, dự án nội bộ và SMTP capture.

1. ADMIN tạo Employee mới. Mở Work Center và tìm theo username. Thử gõ tên một ký tự, phiên bản có/không dấu và hai người cùng tên. Mở đúng hồ sơ, xác nhận xếp phòng và lưu Manager. Thử mở phòng thiếu Manager để quan sát hướng dẫn. Kiểm tra tác vụ biến mất sau khi hoàn tất.
2. Employee gửi Java 4 và tải minh chứng. Manager đánh giá cấp 3. Cho HR mở hàng chờ rồi xác nhận. Kiểm chứng cấp ở Employee, People Search, ma trận, Gap và Candidate Matching trước và sau. Chạy thêm nhánh yêu cầu bổ sung rồi gửi lại và nhánh từ chối có lý do.
3. HR tạo vị trí cần Java 4, Spring Boot 3, Git 2. Employee xem Gap, tạo Roadmap và cập nhật tiến độ. Đổi yêu cầu của vị trí, xem snapshot trước đó và gợi ý khóa học.
4. HR tạo dự án có hai suất và công bố. Manager đề xuất. HR thêm/bỏ cân nhắc, phân công một người, xem suất còn lại. Thử thao tác đồng thời và giới hạn 100%. Hoàn thành phân công, sau đó kiểm tra lịch sử nguồn Staffing trên Employee.
5. Tạo proposal đang chờ, chuyển phòng để mất quan hệ quản lý, sau đó chuyển về. HR xem lý do tự đóng và thời điểm được ghi từ migration 28.
6. HR tạo chu kỳ đánh giá. Manager chỉ xem thành viên trong scope, ghi đánh giá và thử ghi lặp. Employee mở chu kỳ của mình qua thông báo.
7. Kiểm tra chuông, unread, đọc một mục và đọc tất cả. Đổi Manager, xác nhận người cũ mất scope. Chỉ tắt/bật broker thuộc QA để trình bày Outbox phục hồi.
8. Kiểm tra Edge desktop 1440, tablet 768 và mobile 360. Dùng Tab, mũi tên, Escape ở picker/dialog. Đối chiếu tên, số lượng, trạng thái và link sau từng thao tác.

Chỉ bật Gmail nghiệp vụ sau khi xác nhận app QA dùng danh sách cho phép gồm một địa chỉ do chủ dự án kiểm soát, chạy một sự kiện đã chọn, đối soát nội dung và tắt cấu hình ngay sau nghiệm thu. OTP tiếp tục có vòng đời riêng.
