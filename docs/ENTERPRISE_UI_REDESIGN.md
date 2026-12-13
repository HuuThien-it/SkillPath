# SkillPath V3.3.1 — Enterprise UI và trải nghiệm cá nhân

## Baseline và phạm vi

Worktree `F:\SkillPath_V3_ENTERPRISE_UI`, nhánh `feature/skillpath-v3-enterprise-ui`. PR #18 ở HEAD `0a0917f` chứa commit `1c76da0`, migration 29 và ba API Advanced Matching. Baseline source có 38 màn hình, 138 mapping REST và 281 binding thao tác Angular.

Ba ảnh tham khảo định hướng bảng nhân sự có ảnh và kỹ năng, Dashboard học tập và bố cục cài đặt. Các màn hình dùng hệ nhận diện Royal Violet, biểu tượng SkillPath và dữ liệu hiện hành.

| Phần | Thay đổi |
| --- | --- |
| Shell | Sidebar sáng, active tím, nhóm theo quyền, thu gọn trên desktop, drawer trên mobile, breadcrumb và menu tài khoản có ảnh, tên và role. |
| Employee | Lời chào, vị trí, banner mục tiêu và Roadmap, chỉ số năng lực hiện có, công việc, khóa học theo Skill Gap, dự án đang mở, phân công ACTIVE và thông báo gần đây. |
| HR | Đường dẫn tra cứu, xét duyệt, nhu cầu đào tạo, Skill Matrix, khung năng lực, chu kỳ và Staffing bên cạnh báo cáo gốc. |
| Manager | Đội ngũ trực tiếp lấy từ API theo scope, các tác vụ phải xử lý, truy cập lộ trình đội ngũ, đánh giá, Ma trận, chu kỳ, đề xuất và workload. |
| ADMIN | Tác vụ onboarding, quản trị tài khoản/phòng ban/Manager, bảo mật, Skill Matrix và Staffing tổng hợp, kèm số liệu và nhật ký hiện hành. |
| Directory | Tìm tên hoặc username, bộ lọc gốc, reset, tổng số kết quả, phân trang máy chủ, avatar, trạng thái và tối đa ba kỹ năng chính thức trên mỗi dòng. |
| Hồ sơ | Điều hướng theo mục, avatar self-service, liên kết khôi phục mật khẩu OTP và Notification Center. Luồng sửa hồ sơ và xác nhận mật khẩu khi đổi email Google dùng API hiện hành. |
| Staffing | Avatar trong ứng viên, đối chiếu, đề xuất và phân công. Điểm, yêu cầu, availability, shortlist và lịch sử tiếp tục dùng nguồn V3.3. |
| Notification và Work Center | Nhận diện loại sự kiện bằng icon và trạng thái đọc, phân biệt tác vụ cần xử lý bằng nhãn và màu. Deep link gọi đúng route và query parameters. |

## Nguồn Dashboard

- Hồ sơ Employee, kỹ năng và tiến độ từ `GET /api/my/dashboard`. Gợi ý khóa học dùng `GET /api/positions/{id}/gap/courses` cho vị trí mục tiêu hợp lệ đầu tiên trong Roadmap, hoặc vị trí hiện tại. Mỗi thẻ dùng tên, kỹ năng, cấp mục tiêu và tài nguyên thật từ API.
- Dự án dùng danh sách mở đã được phép đọc, phân công dùng `GET /api/staffing/me` với trạng thái ACTIVE. Mức phù hợp chi tiết nằm ở trang dự án theo contract V3.3.
- Đội ngũ Manager lấy từ `GET /api/manager/employees` và áp dụng cùng scope với Directory. Work Center lấy số liệu và tác vụ từ `GET /api/work-center`. Thông báo lấy từ `GET /api/notifications`.
- Course Catalog, Gap, Roadmap và báo cáo dùng công thức và các nguồn đã có. Ảnh bìa dùng biểu tượng và nền theo kỹ năng. Typography dùng stack Royal Violet với font cài đặt sẵn của hệ thống.

## Đối chiếu

| Kiểm kê | V3.3 | V3.3.1 | Lý do |
| --- | ---: | ---: | --- |
| Route màn hình | 38 | 38 | Hồ sơ và cài đặt dùng route hiện có. |
| Mapping REST | 138 | 142 | Ba thao tác avatar cá nhân và một API thumbnail theo lô. |
| Binding Angular | 281 | 288 | Chọn tệp, lưu, hủy xem trước, xóa avatar, thu gọn sidebar, reset và thử lại Directory. |
| Migration | 29 | 30 | Bảng ảnh đại diện độc lập. |

Avatar hiển thị chữ viết tắt từ tên khi dữ liệu ảnh vắng mặt hoặc lỗi. Avatar tác nhân trong thông báo phụ thuộc định danh được cấp quyền trong payload hiện hành. Cài đặt thông báo điều hướng đến Notification Center với bộ lọc và trạng thái đọc thực tế.

[Checklist bảo toàn UI](UI_PRESERVATION_CHECKLIST.md) · [Avatar](AVATAR_MANAGEMENT.md) · [Báo cáo kiểm thử](TEST_REPORT.md).
