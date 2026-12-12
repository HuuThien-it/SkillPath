# SkillPath — Audit hệ thống và hồi quy ngày 13/12/2026

## Phạm vi và phương pháp

- Worktree `F:\SkillPath_V3_WORK_NOTIFICATIONS`, nhánh `feature/skillpath-v3-work-notifications`, baseline Git `067952d343d6c6cd88bcb3741a1145a4c48a8aa0`. Audit trên implementation V3.2.1 và các chỉnh sửa onboarding đã có trong worktree.
- Phân tích Angular, controllers, services, repositories, migration, tài liệu và test. Đối chiếu từ [SRS traceability](SRS_TRACEABILITY.md) và [requirements traceability](REQUIREMENTS_TRACEABILITY.md). Bộ tài liệu SRS gốc và use case gốc chưa được đối chiếu độc lập.
- MySQL `skillpath_full_audit_qa_20261213` dùng migration 01–28. Hai schema sạch tách riêng cho Employee V2 và Position Framework. API QA tại 18092–18094, Edge QA tại 14212, RabbitMQ QA tại 5675/vhost `skillpath_full_audit`, SMTP capture tại 11025. Fixtures do test tạo. Database chính, tài khoản thật, RabbitMQ chính, cổng 8080/4200 và lịch sử Git được giữ nguyên.

| Vai trò | Nhóm chức năng | Màn hình có quyền truy cập |
| --- | ---: | ---: |
| ADMIN | 8 | 12 |
| HR | 12 | 18 |
| MANAGER | 11 | 17 |
| EMPLOYEE | 11 | 15 |

Có 38 route màn hình, 135 mapping phương thức HTTP + đường dẫn và 275 vị trí binding thao tác Angular. Số màn hình theo vai trò có giao nhau. Kiểm kê binding cho biết vị trí lần theo nguồn, còn mức đã chạy được ghi theo suite và theo route. Xem [kiểm kê chức năng](FUNCTION_INVENTORY.md), [ma trận quyền](ROLE_PERMISSION_MATRIX.md) và [luồng nghiệp vụ](BUSINESS_WORKFLOWS.md).

## Findings đã xác minh

| ID | Mức | Nguyên nhân và tác động | Sửa và bằng chứng |
| --- | --- | --- | --- |
| AUD-01 | P1 | Trigger scope migration 27 tự đóng proposal Staffing khi mất điều kiện nhưng luồng này thiếu bản ghi lịch sử chuyển trạng thái. HR thiếu thời điểm và nguyên nhân trong nhật ký. | Migration 28 ghi một sự kiện `CLOSED` với lý do nguồn, actor hệ thống và thời gian ghi. Lifecycle QA chuyển phòng, thấy đúng một sự kiện rồi chuyển lại và xác nhận proposal vẫn đóng. |
| AUD-02 | P1 | Employee được gửi đề xuất kỹ năng khi thiếu Manager. Sau khi có Manager, người nhận mới có thể xem hàng chờ nhưng thiếu thông báo, nên yêu cầu dễ tồn đọng. | Hiển thị tình trạng tại My Skills. Tạo sự kiện outbox cho các đề xuất chờ ở giao dịch phân công. Lifecycle QA xác minh Manager mới nhận sự kiện, Manager cũ hết quyền và HR xác nhận mức chính thức. |
| AUD-03 | P2 | Các truy vấn tìm người có tiêu chí riêng, khiến cùng một username hoặc tên tiếng Việt cho kết quả khác nhau giữa mô-đun. | Chia sẻ chuẩn so khớp tên/username cho Directory, People Search, Matrix, Matching, Staffing, Manager Assignment và Work Center được triển khai. E2E kiểm tra username liên mô-đun. Suite notification/staffing kiểm tra thêm Q, Quyên, quyen và username trên assignments. |
| AUD-04 | P2 | Heading cấp một của Quên mật khẩu đặt trong panel thương hiệu bị ẩn dưới 940px. Hai case Edge ở 768 và 360 thất bại do thiếu heading chính hiển thị. | Tiêu đề của bước khôi phục hiện là heading cấp một. CSS giữ kiểu chữ của form và phần thương hiệu. Xem kết quả Edge cuối bên dưới. |

Tổng finding đã xác minh trong đợt này gồm **P0 0, P1 2, P2 2, P3 0**. Hồi quy trong quá trình sửa People Search phát hiện HTTP 500 khi lưu bộ lọc do thiếu binding trường tên. Đã khôi phục binding giá trị thô và chạy lại suite SRS Completion thành công.

## Final regression

| Nhóm | Trạng thái | Kết quả |
| --- | --- | --- |
| Maven verify | PASS | 55 test, 0 fail, 0 error, 0 skip. Có MySQL live cho search/delivery và RabbitMQ live cho transport. |
| Angular production build | PASS | Bản production build thành công. Initial bundle 378,74 kB, 102,32 kB ước tính truyền tải. |
| API E2E | PASS | 10 suite gồm competency, evidence, Employee V2, HR V2, Manager V2, Position Framework, Roadmap, Project Staffing, Skill Matrix và SRS Completion. Employee V2 và Position Framework dùng hai schema sạch. |
| Business lifecycle | PASS | Missing Manager → submit + evidence → reassignment → notification Manager → review → HR xác nhận level Java 3. Kiểm tra vị trí, quyền Manager cũ, lịch sử scope, chu kỳ và chống submit hai lần. |
| MySQL QA | PASS | Áp dụng mới 01–28 và nâng cấp riêng schema QA từ 27 lên 28. Chuyển phòng đóng đúng một lần. Trên tập dữ liệu kiểm tra, 0 cặp kỹ năng chính thức trùng, 0 sự kiện proposal mồ côi, 0 role quá suất và 0 mốc workload quá 100%. API và SQL độc lập cùng trả 1.045 Employee, 1.014 bản ghi kỹ năng đã xác nhận và 1.032 công việc onboarding. |
| RabbitMQ và SMTP capture | PASS | Chuỗi cạnh tranh quyết định HR 201/409 và in-app/email tới đúng recipient QA. Mẫu API 85 ms, in-app và SMTP khoảng 1.990 ms. SMTP đi vào capture loopback. |
| RabbitMQ tắt/bật | PASS | Chỉ dừng ứng dụng RabbitMQ QA. Outbox ghi BROKER_UNAVAILABLE sau 1.684 ms, giao lại xong sau 13.002 ms kể từ lúc broker khởi động lại. |
| Edge production | PASS | 204/204 lượt kiểm tra, 192 ảnh ở 1440/768/360. Quên mật khẩu qua cả ba viewport sau khi sửa heading. Đã kiểm tra route được phép và chuyển hướng khi sai vai trò. |
| ADMIN Onboarding API và Edge | PASS | Q, Tân/Tan/TÂN, username, Quyên/quyen, ký tự tìm kiếm theo nghĩa đen, trùng tên, phân trang, Manager bị khóa, notification và deep link. Edge 1440/768/360 kiểm tra ArrowDown, Enter, Escape, click outside, clear, focus, phân công, Work Center và luồng thiếu Manager. 15 ảnh bổ sung. |
| Security theo vai trò và phiên | PASS trong tập đã chạy | Role guard, quyền Manager của người khác, scope sau đổi phòng, phiên tài khoản bị vô hiệu, chống xử lý đồng thời, OTP/reset test, giới hạn truy cập Work Center và thông báo. |
| Accessibility chuyên sâu | NOT RUN | Smoke có viewport, heading và overflow. Kiểm tra toàn diện thứ tự focus, screen reader, WCAG AA và keyboard từng thao tác còn thiếu. |
| Google/Gmail thật, fault injection và load production | NOT RUN | Chưa dùng tài khoản thật trong audit này. Chưa dừng process đúng khoảng publish–ack, chưa đo 100 concurrent hoặc đo trên cấu hình production. |
| npm Registry audit hiện tại | BLOCKED | Automatic approval review từ chối truy cập Registry ở đợt trước do gửi metadata package. Đọc cây dependency cục bộ thành công. Số lịch sử là production 0, full 15 gồm 14 moderate và 1 high, cần kiểm tra lại trước release. |

Lần chạy API đầu có hai thất bại. SRS Completion đã qua sau khi sửa binding lưu filter. Employee V2 đã qua sau khi chuyển sang schema mới có đúng catalogue mặc định. Các lần chạy được giữ lại trong thư mục evidence.

### Hiệu năng trên MySQL QA

1.000 Employee tổng hợp, 60 request mỗi endpoint, 12 đồng thời, localhost. Đơn vị ms, 360 request không lỗi ở mẫu này.

| Endpoint | Median | P95 |
| --- | ---: | ---: |
| People Search | 39 | 73 |
| Skill Matrix | 121 | 174 |
| Skill Gap | 23 | 36 |
| Competency Dashboard | 256 | 398 |
| Candidate Matching | 148 | 232 |
| Work Center | 31 | 52 |

### Nghiệp vụ cần xác nhận

- Employee có được gửi đề xuất khi thiếu Manager trong mọi đơn vị hay chỉ ở các đơn vị chọn trước. Hành vi hiện tại vẫn cho gửi và có tín hiệu khi ADMIN phân công.
- Cách kết thúc Assessment Cycle khi Manager chỉ đánh giá một phần, quyền Committee độc lập với HR, phạm vi chấp nhận chứng chỉ và quyền tạo chu kỳ định kỳ.
- Trách nhiệm với assignment đang hoạt động khi Employee bị khóa, thời gian lưu lịch sử audit và tài liệu đính kèm, quyền tra cứu dữ liệu lịch sử.
- Chính sách gửi email nghiệp vụ thật, thủ tục xử lý trạng thái giao hàng chưa xác định và các ngưỡng SLA. Tham chiếu [ma trận sự kiện](NOTIFICATION_EVENT_MATRIX.md).
- Tại thời điểm audit ban đầu, Account Management và Approval Queue còn thiếu chuẩn tìm người chung. Release checkpoint bên dưới ghi phần đã xử lý. Test sâu từng thao tác và kiểm tra độc lập toàn bộ ngoại lệ trong ma trận quyền vẫn còn.

## Evidence và nghiệm thu

- `backend/target/full-system-audit/` chứa JSON kết quả, log API, screenshots Edge và SMTP capture. Git ignore toàn bộ thư mục.
- [Hướng dẫn UAT](UAT_GUIDE.md) có kịch bản bốn vai trò, luồng người mới, skill, staffing, notification và tình huống ngoại lệ.
- [Báo cáo test](TEST_REPORT.md) có lệnh chạy lại trong môi trường QA. Danh sách trạng thái Git cuối nằm trong [danh sách tệp](FULL_SYSTEM_AUDIT_FILES.md).

## Release stabilization V3.2.1

Account Management, Approval Queue, Manager Reports và Admin Audit đã dùng chung chuẩn tìm người. Khôi phục scope qua mở khóa, khôi phục role hoặc đổi phòng thông báo cho Manager về đề xuất còn chờ. HR thấy assignment đang hoạt động của người bị khóa trong Work Center. Cấu hình email workflow giới hạn đúng một địa chỉ profile và giữ kết quả SMTP mơ hồ ở `UNKNOWN`. [Release checkpoint và backlog](V3_2_1_RELEASE_REVIEW.md).

Bản sửa đủ để chủ dự án chạy UAT trên môi trường cô lập. Readiness production còn phụ thuộc nghiệm thu chủ dự án, coverage theo thao tác, kiểm tra accessibility, dependency scan cập nhật, thử ngưỡng tải và phương án vận hành broker/SMTP. Khi triển khai, áp dụng migration 28 sau 27 bằng tài khoản migration có quyền trigger và kiểm tra forward upgrade trên staging có dữ liệu đại diện.
