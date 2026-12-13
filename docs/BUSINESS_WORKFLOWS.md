# Vòng đời nghiệp vụ SkillPath

## Employee và phạm vi

ADMIN tạo tài khoản, xếp phòng, xác nhận rồi gán Manager đủ điều kiện. Hai bước có thể tách rời. Work Center giữ một tác vụ cho Employee nếu còn thiếu phòng hoặc thiếu quan hệ quản lý hiệu lực. HR gán vị trí hiện tại. Khi đổi phòng, đổi Manager hoặc khóa tài khoản, phạm vi đọc và ghi thay đổi theo nguồn. Proposal còn chờ có thể tự đóng theo quy tắc. Work Center HR hiển thị assignment đang hoạt động của tài khoản bị khóa. HR mở đúng phân công để xem xét và ghi lý do nghiệp vụ nếu phải hủy.

## Kỹ năng, minh chứng và Gap

Employee gửi tự đánh giá và có thể gắn tệp hợp lệ. Employee thiếu Manager được hướng dẫn liên hệ ADMIN. Khi ADMIN phân công hoặc khôi phục scope hiệu lực, Outbox gửi cho Manager các hồ sơ đang chờ bước Manager. Hồ sơ đã chuyển sang HR giữ nguyên trạng thái và lịch sử. Luồng chuẩn là `PENDING_MANAGER → APPROVED_MANAGER → CONFIRMED_HR`. Từ chối đưa về `REJECTED`. Yêu cầu bổ sung dùng `EVIDENCE_MANAGER` hoặc `EVIDENCE_HR`. Gửi lại cần có tệp mới và quay lại đúng bước. Quyết định cạnh tranh kiểm tra trạng thái trong giao dịch. Chỉ HR xác nhận mới cập nhật cấp chính thức. Cấp chính thức quyết định Gap, coverage và matching.

## Vị trí, khóa học và Roadmap

HR cấu hình yêu cầu. Gap đọc yêu cầu đang hiệu lực và cấp chính thức. FR-13 dùng tỷ lệ số yêu cầu đạt trên tổng, ngưỡng 70% trước khi làm tròn. Roadmap tạo từ Gap và giữ snapshot yêu cầu. Cập nhật tiến độ dùng version ghi lịch sử. Khóa học ngừng hoạt động được loại khỏi gợi ý. Tiến độ học tập là dữ liệu riêng.

## Chu kỳ đánh giá

HR tạo khoảng ngày và chọn phòng ban để snapshot thành viên. Manager đọc và ghi trong phạm vi hiện hành, với unique theo chu kỳ, Employee và kỹ năng. Chạy job nhắc hạn theo múi giờ nghiệp vụ, kiểm tra lại lịch khi giao. Rule hiện hành coi thành viên có đánh giá là hoàn thành. Mô hình bộ tiêu chí snapshot hoặc nút xác nhận hoàn thành cần quyết định sản phẩm.

## Staffing

Dự án đi từ `DRAFT → OPEN → IN_PROGRESS → COMPLETED`, có nhánh `CANCELLED` theo contract. HR cấu hình nhu cầu, số suất, thời gian, kỹ năng tối thiểu và trạng thái tuyển. Manager đề xuất nhân viên đang thuộc phạm vi. HR có thể xem xét, không chọn hoặc phân công. Danh sách cân nhắc là dữ liệu riêng.

Phân công kiểm tra cửa sổ thời gian, suất và tổng workload trong ngày giao nhau. Thiếu kỹ năng yêu cầu lý do ngoại lệ. Phân công thành công ghi quyết định, cập nhật proposal và Outbox cùng giao dịch. Sửa/hủy/hoàn thành theo version và điều kiện trạng thái. Hoàn thành tạo một mục lịch sử Staffing. Proposal chờ chuyển `CLOSED` do mất scope, đóng dự án, vai trò hoặc đủ suất và được ghi sự kiện từ migration 28. Hệ thống giữ nguyên các đề xuất đã đóng khi nguồn được khôi phục.

## Notification và ngoại lệ

Ghi nghiệp vụ và Outbox trong giao dịch. Sau commit, publisher claim theo lease và chuyển đến queue đúng kênh. Consumer kiểm tra quyền, chống trùng và ACK. Broker lỗi thử lại theo chính sách. Lỗi format đi DLQ. Kênh email mơ hồ được lưu `UNKNOWN` để đối soát. Deep link phải qua guard/API, và đọc thông báo chỉ thay đổi thời điểm đọc.

## V3.3 — Từ nhu cầu đến quyết định Staffing

HR đặt trọng số và loại kỹ năng. Manager kiểm tra mức phù hợp trong scope rồi gửi đề xuất. HR so sánh 2–4 người, chọn khoảng ngày, xác nhận khả năng tham gia và ghi lý do ngoại lệ nếu cần. Phân công lưu căn cứ tại thời điểm giao dịch. Employee nhận thông báo nghiệp vụ rồi xem cơ hội và bước phát triển của riêng mình. Các lượt đọc và xếp hạng không tạo thông báo. [Quy trình V3.3](ADVANCED_MATCHING.md).
