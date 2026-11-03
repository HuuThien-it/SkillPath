# Đối chiếu SRS và code — SkillPath (theo từng giai đoạn)

> Bảng đầu tiên ghi **hiện trạng Phase 1 tại thời điểm khởi tạo**, không phải tiến độ mới nhất. Xem các mục cập nhật giai đoạn bên dưới để biết chức năng đã triển khai và mức độ kiểm thử.

Nguồn: tài liệu `Hệ thống quản lý lộ trình kỹ năng_SRS.docx` trong ZIP SRS của đề tài.

| Yêu cầu | Nội dung SRS | Trạng thái triển khai |
|---|---|---|
| FR-01 | Quản lý tài khoản | Chưa làm |
| FR-02 | Phân quyền | Chưa làm |
| FR-03 | Quản lý danh mục kỹ năng | **Một phần:** SELECT danh mục từ MySQL, tìm kiếm/lọc tại Angular; chưa CRUD và phân quyền HR |
| FR-04 | Loại/cấp độ kỹ năng | **Một phần:** 2 loại kỹ năng TECHNICAL/SOFT; chưa thiết lập cấp độ |
| FR-05 | Cập nhật kỹ năng cá nhân | Chưa làm |
| FR-06 | Upload chứng chỉ | Chưa làm |
| FR-07 | Manager đánh giá | Chưa làm |
| FR-08 | HR xác nhận | Chưa làm |
| FR-09 | Lưu lịch sử | Chưa làm |
| FR-10 | Skill Gap | Chưa làm |
| FR-11 | Career Roadmap | Chưa làm |
| FR-12 | Gợi ý khóa học | Chưa làm |
| FR-13 | Gợi ý vị trí | Chưa làm |
| FR-14 | Tìm kiếm nhân sự | Chưa làm |
| FR-15 | Dashboard năng lực | Chưa làm (UI hiện tại chỉ đếm kỹ năng trong danh mục) |
| FR-16 | Email thông báo | Chưa làm |

API Phase 1: `/api/health` và `/api/skills`.

## Cập nhật giai đoạn 2 — danh mục kỹ năng

- CRUD danh mục kỹ năng (thêm, sửa, xóa mềm, tìm kiếm, lọc) đã bổ sung **mã nguồn** trong bản Phase2 và cần được kiểm thử thực tế trên máy người dùng.
- Bộ API ghi dữ liệu hiện chỉ là **demo local**, bị tắt mặc định bởi `SKILL_DEMO_WRITES_ENABLED=false`. **Chưa có JWT/RBAC** nên chưa đủ điều kiện coi là module quản trị hoàn chỉnh theo SRS.
- Luồng Employee khai báo → Manager đánh giá → HR xác nhận, Skill Gap và lộ trình nghề nghiệp **chưa được thực hiện**.

## Cập nhật giai đoạn 3 — JWT và tài khoản

- FR-01: **Một phần:** đăng nhập tên tài khoản/mật khẩu, quản trị viên tạo tài khoản, lưu mật khẩu dạng BCrypt; chưa có đổi/quên mật khẩu, khóa tài khoản qua UI.
- FR-02: **Một phần:** backend thực thi RBAC cho API danh mục và tài khoản; chưa phân quyền tất cả nghiệp vụ theo đặc tả.
- FR-03: **Một phần:** tính năng thêm/sửa/xóa mềm danh mục và lọc trên FE; phân quyền ADMIN/HR đã được thêm ở mã nguồn, chờ chạy thử.
- FR-04 đến FR-16: trạng thái vẫn theo bảng ban đầu; chưa triển khai nghiệp vụ tiếp theo.
- **Chưa kiểm thử giai đoạn 3 trên máy người dùng**: cần minh chứng login thành công/sai mật khẩu, API 401/403, quyền Admin/HR/Manager/Employee.

## Giai đoạn 4 và 5 — cập nhật theo module (đánh dấu sau khi kiểm thử)

- FR-05: Employee tạo đề xuất kỹ năng tự đánh giá (`/my-skills`, `PENDING_MANAGER`). Người dùng đã gửi Java 3/5 và nhìn thấy yêu cầu trên giao diện.
- FR-07: Bổ sung Manager đánh giá hoặc từ chối yêu cầu của Employee **được phân công** qua `/approvals`; chờ kiểm thử trên máy.
- FR-08: Bổ sung HR xác nhận/từ chối sau Manager; chỉ HR xác nhận mới cập nhật `employee_skills`; chờ kiểm thử.
- FR-09: Bổ sung bảng `skill_request_reviews` lưu lịch sử quyết định theo 2 bước; chờ kiểm thử.
- C-03: Giới hạn quyền theo **quan hệ phân công Manager → Employee trực tiếp**, chưa đủ mô hình phòng ban/nhóm đầy đủ của SRS.
- FR-06, FR-10–16: chưa hoàn thành (giao diện Dashboard hiện tại chỉ thống kê **danh mục kỹ năng**, không phải thống kê năng lực thật).
![alt text](image.png)
