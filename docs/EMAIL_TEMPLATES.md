# Email nghiệp vụ

`WorkflowEmail` dùng SMTP cấu hình hiện hữu với cờ email nghiệp vụ riêng và giá trị mặc định tắt. Cả publisher và worker legacy kiểm tra đúng một địa chỉ profile qua `SKILL_WORKFLOW_EMAIL_RECIPIENT`. Giá trị rỗng hoặc không khớp khiến bản ghi email kết thúc `SKIPPED`. OTP có vòng đời độc lập. Mỗi sự kiện dùng tiêu đề tiếng Việt theo loại, lời chào hiển thị tên đã escape trong HTML, CTA theo URL cơ sở đã kiểm tra và fallback văn bản thuần UTF-8. Nội dung dùng layout bảng và màu Royal Violet.

Kiểm tra người nhận còn hoạt động, đúng vai trò và phạm vi, địa chỉ duy nhất và hợp lệ tại thời điểm lấy. Địa chỉ hiện hành sau khi đổi profile được dùng nếu hợp lệ. Tài khoản `spdemo_*` và các miền ví dụ được bỏ qua. URL môi trường dùng HTTPS, riêng localhost được dùng HTTP cho QA. CTA yêu cầu đăng nhập và truy vấn quyền từ ứng dụng.

Lỗi xác thực hoặc máy chủ từ chối địa chỉ định danh được ghi theo mã, lỗi tạm thời có thể xác định được retry có giới hạn. Timeout làm trạng thái gửi mơ hồ, hoặc tiến trình mất lease sau khi claim, cần đối soát SMTP qua trạng thái `UNKNOWN`. Không ghi vào log email, tên hay bí mật SMTP.

Dùng `scripts/test-work-notification-qa.mjs` với backend QA trỏ SMTP về loopback. Đặt hai biến `SKILL_WORKFLOW_EMAIL_RECIPIENT` và `SKILLPATH_QA_ALLOWED_CAPTURE_ADDRESS` bằng cùng một địa chỉ synthetic. Capture loopback tắt SMTP auth và STARTTLS. Email ghi ra tệp `.eml` QA khi có biến `SKILLPATH_WORK_QA_EMAIL`. Đợt Gmail nghiệp vụ thật cần phê duyệt và địa chỉ do chủ dự án kiểm soát.
