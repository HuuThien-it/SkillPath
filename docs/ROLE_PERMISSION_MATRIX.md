# Ma trận quyền SkillPath

Quyền có hiệu lực do API xác minh JWT, phiên hiện tại, role và quyền theo đối tượng. Link hiển thị theo Angular guard/sidebar. Dấu — biểu thị luồng không cấp quyền trực tiếp trong vai trò đó.

| Module | ADMIN | HR | MANAGER | EMPLOYEE |
| --- | --- | --- | --- | --- |
| Tài khoản và nhật ký | Tạo, sửa tên, khóa/mở, đổi role, thu hồi phiên, tìm kiếm, xem audit | — | — | — |
| Phòng ban và quản lý | Tạo/sửa/ngừng phòng, chuyển thành viên, phân công Manager | Danh mục lọc và hồ sơ trong quyền | Xem phòng ban và nhân viên đang quản lý | Xem thông tin công việc của mình |
| Hồ sơ / email / đăng nhập | Sửa hồ sơ mình | Sửa hồ sơ mình | Sửa hồ sơ mình | Sửa hồ sơ mình |
| Danh mục kỹ năng | Đọc, tạo, sửa, ngừng theo API | Đọc, tạo, sửa, ngừng, cập nhật taxonomy | Đọc | Đọc |
| Đề xuất kỹ năng | — | Xét duyệt bước HR, yêu cầu bổ sung, đọc lịch sử theo nghiệp vụ | Đánh giá, từ chối, yêu cầu bổ sung theo scope | Tạo, xem, gắn minh chứng và gửi lại đề xuất của mình |
| Minh chứng | — | Đọc/tải theo nghiệp vụ | Đọc/tải trong scope | Upload, liên kết, đọc/tải tệp của mình |
| Directory và People Search | Công cụ quản trị tài khoản riêng | Đọc hồ sơ, lọc, CSV, quản lý bộ lọc cá nhân | Đọc/lọc/CSV trong scope, quản lý bộ lọc cá nhân | — |
| Vị trí | — | Tạo/sửa/ngừng, gán vị trí hiện tại | Xem hồ sơ và Gap của Employee trong scope | Xem Gap, hiện tại, mục tiêu và gợi ý |
| Khóa học và Roadmap | — | Quản lý khóa học, xem hồ sơ và lộ trình qua API phù hợp | Đọc trong scope | Tạo lộ trình, cập nhật tiến độ và đọc gợi ý của mình |
| Skill Matrix | Tổng hợp và CSV tổng hợp | Phân tích chi tiết và CSV | Phân tích chi tiết/CSV trong scope | Ma trận cá nhân |
| Chu kỳ | — | Tạo, đọc tiến độ | Đọc/đánh giá theo scope và danh sách thành viên | Xem chu kỳ của mình |
| Staffing | Dashboard tổng hợp | Quản lý dự án/vai trò, shortlist, quyết định đề xuất, phân công và lịch sử | Xem dự án công bố, đề xuất trong scope, xem phân công thuộc scope | Xem dự án hợp lệ, matching và phân công của mình |
| Lịch sử dự án | — | Đọc hồ sơ Employee | Đọc trong scope | Tạo/sửa/xóa mục tự khai, đọc mục nguồn STAFFING |
| Work Center | Hàng đợi tiếp nhận, tình trạng giao tin | Hàng đợi HR | Hàng đợi scope | Việc và mục theo dõi của mình |
| Notification Center | Mục của mình | Mục của mình | Mục của mình và quyền hiện hành | Mục của mình |

Các điểm xác nhận đặc biệt gồm phiên cũ khi account bị khóa, scope sau khi đổi phòng/Manager, ràng buộc một cấp chính thức, workflow phiên bản, và từ chối đọc thông báo người khác. Xem từng annotation và route tại [kiểm kê](FUNCTION_INVENTORY.md).

## Quyền Advanced Matching V3.3

| Vai trò | Đọc và thao tác |
| --- | --- |
| ADMIN | Dashboard Staffing tổng hợp theo quyền hiện hành |
| HR | Đọc và sửa policy bằng version vai trò, lọc, so sánh, shortlist, phân công và xem snapshot audit |
| MANAGER | Đọc và so sánh Employee đang trong scope, gửi đề xuất, theo dõi kết quả |
| EMPLOYEE | Mức phù hợp và gợi ý phát triển của chính mình trên dự án đã công bố |

API kiểm lại scope cho tất cả ID so sánh. Nếu có ID nằm ngoài phạm vi, trả 404 cho toàn bộ yêu cầu. [Chi tiết API](API_DOCUMENTATION.md).

## Avatar V3.3.1

| Vai trò | Avatar đầy đủ | Thumbnail |
| --- | --- | --- |
| ADMIN | Quản lý của mình | Tài khoản theo quyền quản trị |
| HR | Quản lý của mình | Của mình và Employee theo Directory HR |
| MANAGER | Quản lý của mình | Của mình và Employee có quan hệ trong `manager_employee_scope` hiện tại |
| EMPLOYEE | Quản lý của mình | Của mình |

Kiểm tra quyền thumbnail ở từng truy vấn batch bằng tài khoản đang hoạt động. Mất scope có hiệu lực cho yêu cầu tiếp theo. Team Directory và tag kỹ năng giữ điều kiện role/scope của Directory. [Chi tiết quyền và lưu trữ Avatar](AVATAR_MANAGEMENT.md).
