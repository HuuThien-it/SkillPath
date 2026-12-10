# Tiến độ triển khai MVP

| FR/AC | Hiện có | Còn thiếu | Kiểm thử | Ưu tiên |
|---|---|---|---|---|
| FR-02/07, AC-12 | Phân công trực tiếp, giới hạn danh sách và thao tác duyệt | Mô hình phòng ban đầy đủ | PASS test Manager cũ và hai yêu cầu HTTP đồng thời trên MySQL QA | 1 |
| FR-10, AC-08 | HR chỉnh khung năng lực, Employee phân tích theo vị trí | Kiểm tra thao tác UI trong trình duyệt | PASS API MySQL QA, Angular build | 2 |
| FR-11, AC-09 | Roadmap, tiến độ, lịch sử, vị trí hiện tại và gợi ý khóa học | Xem báo cáo nghiệm thu | PASS HTTP/MySQL QA | 3 |
| FR-06, AC-03/04 | Upload và tải file theo quyền, giữ URL cũ | Xem báo cáo nghiệm thu | PASS HTTP/MySQL QA | 4 |
| FR-15/12 | Dashboard năng lực và gợi ý khóa học từ MySQL | Phòng ban đầy đủ chưa có; Manager dùng phân công | PASS HTTP/MySQL QA | 5 |
| FR-09, AC-14 | Lịch sử duyệt và khóa tài khoản | Audit trước/sau đầy đủ, gửi lại yêu cầu | Chưa chạy | 6 |
| AI/RAG | — | Chờ nghiệp vụ cốt lõi | Chưa chạy | Sau MVP |

Phạm vi Manager của MVP dùng bảng phân công trực tiếp. Khi ghi quyết định, backend đọc và giữ khóa trên hàng phân công hiện tại đến hết giao dịch. Admin khóa hàng Employee để hai thao tác tạo phân công ban đầu không chạy đồng thời.

## Khung năng lực và Skill Gap

Migration `08_position_framework.sql` tạo bảng vị trí và khóa chính ghép cho kỹ năng yêu cầu. HR quản lý qua `/api/positions`. Employee chọn vị trí hoạt động và phân tích qua `GET /api/positions/{id}/gap`. Backend lấy danh tính từ JWT và chỉ đọc `employee_skills` đã xác nhận.

Tỷ lệ đáp ứng là phần trăm số yêu cầu đã đạt, làm tròn đến số nguyên. Giao diện gắn ưu tiên Cao nếu khoảng thiếu từ 3 cấp, Thường nếu thiếu 1–2 cấp và để trống nếu đã đạt. Đây là quy ước hiển thị của dự án.

## Career Roadmap

Employee mở `/roadmap`, chọn vị trí mục tiêu và tạo hoặc mở lộ trình. Mỗi cặp Employee/vị trí có một lộ trình. Lộ trình lưu ảnh chụp tên vị trí, kỹ năng còn thiếu, cấp đã xác nhận và cấp mục tiêu tại thời điểm tạo. HR chỉnh khung năng lực sẽ thay đổi Skill Gap hiện tại; lộ trình đã lưu tiếp tục dùng ảnh chụp lúc tạo.

Tiến độ là trung bình phần trăm học tập của các bước, làm tròn đến số nguyên. Không có bước thiếu nghĩa là lộ trình hoàn thành 100%. Thay đổi tiến độ ghi audit trước/sau, người thay đổi và thời gian. Phiên bản của từng bước ngăn ghi đè khi hai yêu cầu gửi cùng lúc. Kỹ năng chính thức vẫn cập nhật qua HR.

Demo trên MySQL QA mới: áp dụng migration 01–09, chạy backend và Angular với cấu hình QA. Tạo vị trí qua HR, đăng nhập Employee, mở Skill Gap rồi Lộ trình phát triển, chọn vị trí và lưu tiến độ một bước. Để chạy bộ kiểm thử HTTP có sẵn, dùng backend QA cổng 38088, Admin QA `qa_admin` và đặt `SKILLPATH_QA_ADMIN_PASSWORD`, rồi chạy `node scripts/test-roadmap-qa.mjs`. Script tạo dữ liệu kiểm thử, yêu cầu schema QA mới có danh mục mẫu.

Vị trí hiện tại và danh mục khóa học được bổ sung ở checkpoint bên dưới. Xem TEST_REPORT.md để đối chiếu kết quả kiểm tra trình duyệt.


## Chứng chỉ, Dashboard và gợi ý khóa học

Employee dùng /my-skills để upload theo kỹ năng hoặc mở mục minh chứng trên từng đề xuất để đính kèm. HR và Manager mở /approvals để tải minh chứng liên quan. Hồ sơ năng lực vẫn chỉ cập nhật qua quy trình HR xác nhận.

HR và Manager xem thống kê thật tại /dashboard. Các số liệu xác nhận dựa trên hồ sơ chính thức, số đề xuất chờ được hiển thị riêng. Manager chỉ xem nhân viên trực tiếp quản lý.

HR dùng /positions để quản lý khóa học và gán vị trí hiện tại. Employee dùng /roadmap để xem vị trí hiện tại, tiến độ và gợi ý khóa học theo từng bước. Khung năng lực của lộ trình giữ snapshot. Gợi ý dùng danh mục đang hoạt động, do đó HR có thể chỉnh hoặc tắt khóa mà không sửa lộ trình cũ.

Demo trên MySQL QA riêng: áp dụng migration 01–11. HR tạo vị trí yêu cầu Java cấp 4 và thêm khóa học Java cấp 4. Employee có Java cấp 3 do HR xác nhận mở Skill Gap, tạo Roadmap, kiểm tra gợi ý rồi lưu tiến độ. Mở /my-skills, gửi đề xuất hoặc đính kèm minh chứng vào đề xuất phù hợp. Dùng Manager đã được Admin phân công và HR để kiểm tra tệp tại /approvals và so số liệu /dashboard.


## Handoff 10/12/2026

Checkpoint local ở aa95b09 trên fix/manager-assignment-scope. Maven verify 15/15 và Angular build đã chạy lại. MySQL QA và Edge dùng kết quả đã chạy ở checkpoint MVP. Xem NEXT_SESSION_HANDOFF.md để xác minh manifest, thứ tự migration và PR trước khi tiếp tục.
