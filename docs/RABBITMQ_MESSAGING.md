# RabbitMQ và Transactional Outbox

## Cấu hình

Dùng RabbitMQ 4.3.6 native hoặc một instance RabbitMQ AMQP 0.9.1 tương thích, với tài khoản và vhost riêng. Spring Boot 4.0.9 quản lý phiên bản Spring AMQP. `SKILL_MESSAGING_ENABLED` bật publisher và consumers. `SKILL_IN_APP_ENABLED` và `SKILL_WORKFLOW_EMAIL_ENABLED` điều khiển từng kênh. `SKILL_WORKFLOW_EMAIL_RECIPIENT` giới hạn SMTP nghiệp vụ theo đúng một địa chỉ profile. Địa chỉ không khớp bị đánh dấu `SKIPPED`, độc lập với in-app. Biến môi trường nằm trong `.env.example`. Gán thông tin đăng nhập qua môi trường hoặc kho bí mật. Dùng TLS và quyền tối thiểu phù hợp môi trường triển khai. QA bind vào loopback, có dữ liệu độc lập.

## Topology

| Thành phần | Cấu hình |
| --- | --- |
| Topic exchange | `skillpath.events` durable |
| Hàng chính | `skillpath.notification.inapp` và `skillpath.notification.email`, durable quorum |
| Routing | `inapp.<kind>` và `email.<kind>`. Ví dụ `inapp.staff.assign.created`. |
| DLX/DLQ | `skillpath.notification.dead` → `skillpath.notification.inapp.dlq` hoặc `skillpath.notification.email.dlq`. |
| Payload | JSON phiên bản 1 gồm delivery ID và dispatch token. Correlation ID đi kèm header. |

## Giao tin và khôi phục

1. Module nghiệp vụ ghi outbox cùng giao dịch. Sau commit, publisher tạo các lượt giao kênh còn thiếu, lấy một lượt đến hạn bằng `FOR UPDATE SKIP LOCKED`, rồi thả khóa trước khi gọi RabbitMQ.
2. AMQP message đánh dấu persistent. Publisher dùng mandatory và correlated confirm. NACK, timeout, không định tuyến được và thiếu kết nối trả về mã đã làm sạch. Tối đa 6 lượt phát, backoff theo MySQL. Dispatch token và thời hạn lease chống cập nhật từ worker hết quyền.
3. Consumer dùng manual ACK và prefetch 8. Xử lý in-app có chèn duy nhất và đổi trạng thái trong cùng giao dịch. Email khóa quyền xử lý bằng lease, kiểm tra SMTP và cập nhật trạng thái riêng. Retry SMTP có thể xác định được dùng backoff tối đa 4 lượt giao. Kết quả SMTP mơ hồ dùng `UNKNOWN` để đối soát. Message lỗi định dạng đi tới DLQ. Lỗi nghiệp vụ và các lượt hết ngân sách giữ trạng thái trong MySQL.
4. Retry do ứng dụng được lưu bền theo kênh trong MySQL. Các lượt đã phát nhưng quá 30 phút chưa thấy consumer được xem xét phát lại bằng token mới. DLX dành cho message bị broker hoặc consumer loại, còn MySQL giữ lịch sử trạng thái kênh. Việc giao là at-least-once với chống trùng ở consumer.

## Chuyển từ worker cũ

Chạy migration theo thứ tự và chuyển tất cả bản ứng dụng khỏi phiên bản cũ trước khi bật cờ broker. Worker cũ mới chỉ nhận `transport=LEGACY`. Khi bật RabbitMQ và email nghiệp vụ, publisher nhập những hàng legacy còn `PENDING` vào kênh EMAIL, giữ `available_at` và số lần thử. Các hàng `SENT`, `FAILED`, `SKIPPED` và `UNKNOWN` giữ nguyên. Lease legacy quá hạn chuyển `UNKNOWN`. Các hàng legacy nhập vào kênh email được đánh dấu `MIGRATED`. Khi rollback về chế độ local cũ, hàng đã chuyển sang broker giữ trạng thái để vận hành đối soát trên cùng phiên bản schema. OTP tiếp tục dùng luồng đồng bộ hiện có.

## Nghiệm thu

Dùng broker/QA schema riêng và SMTP capture. Thực hiện một nghiệp vụ tạo Outbox khi broker QA đang tắt, xem trạng thái chờ và mã lỗi, bật lại đúng instance QA, rồi xem trạng thái giao và thông báo nhận được. Chỉ dừng instance QA của bài thử. `scripts/test-rabbit-recovery-qa.ps1` thực hiện chu trình dừng/khởi động app với node QA có tên riêng và kiểm tra trạng thái từ MySQL đến API người nhận. Giữ DLQ và các trạng thái `UNKNOWN` để đối soát. Xem [Spring AMQP confirms](https://docs.spring.io/spring-amqp/reference/amqp/template.html), [RabbitMQ reliability](https://www.rabbitmq.com/docs/reliability) và [RabbitMQ DLX](https://www.rabbitmq.com/docs/dlx).
