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

## Kiểm chứng Position Framework và Career Roadmap

| Yêu cầu | Bằng chứng | Trạng thái |
|---|---|---|
| FR-10, UC-08, AC-08 | HTTP/MySQL QA. Java 3/4 có Gap 1. Spring Boot chờ HR và Git chờ Manager đều có mức xác nhận 0. Có kiểm tra vị trí rỗng, ngừng hoạt động, phân quyền và dữ liệu của Employee khác. | PARTIAL, browser BLOCKED |
| FR-11, UC-07, AC-09 | HTTP/MySQL QA. Tạo từ Skill Gap thật, lưu bước và tiến độ, lịch sử, snapshot, quyền xem theo phân công và phiên bản chống ghi đè. | PARTIAL, browser BLOCKED, chưa có khóa học gợi ý và dữ liệu vị trí hiện tại |


## Checkpoint chứng chỉ, Dashboard và Roadmap

| FR / UC / AC / BR | Implementation | API | Angular | Bằng chứng | Trạng thái |
|---|---|---|---|---|---|
| FR-06, UC-04, AC-03, AC-04, BR-11 | EvidenceController, EvidenceComponent, 10_skill_evidence.sql | /api/evidence; /api/evidence/{id}/file | /my-skills, /approvals | Unit PDF/PNG. HTTP QA upload/tải, định dạng, dung lượng, ownership, scope và liên kết đề xuất. Edge 360 px upload/tải file thật. | VERIFIED |
| FR-10, UC-08, AC-08 | PositionService, PositionsComponent, 08_position_framework.sql | /api/positions/{id}/gap | /positions | MySQL QA loại đề xuất đang chờ. Edge 360 px kiểm chứng Java 3/4, Gap 1. | VERIFIED |
| FR-11, UC-07, AC-09 | RoadmapService, CourseController, RoadmapComponent; 09 và 11 | /api/roadmaps; /api/employee-positions/me | /roadmap | MySQL QA kiểm tra snapshot, quyền, phiên bản, lịch sử, vị trí hiện tại. Edge 360 px tạo, xem gợi ý và lưu tiến độ. | VERIFIED |
| FR-12, UC-09, AC-10 | CourseController, CourseCatalogComponent, RoadmapComponent, 11_course_catalog.sql | /api/courses; /api/roadmaps/{id}/courses | /positions, /roadmap | HTTP QA kiểm tra đúng cấp, scope, URL và tắt khóa học. Edge HR tạo khóa học, Employee thấy gợi ý Java cấp 4. | VERIFIED |
| FR-15, UC-12, AC-13, NFR-01, BR-13 | CompetencyDashboardController, CompetencyDashboardComponent | /api/dashboard/competencies | /dashboard | HTTP QA đối chiếu số liệu thật và Manager ngoài scope. Edge HR desktop và Manager 360 px. | PARTIAL — đã kiểm chứng phân công trực tiếp; chưa có trường phòng ban |


## Xác nhận handoff 10/12/2026

Backend và frontend được build lại, không đổi trạng thái SRS ở checkpoint này. FR-15 vẫn PARTIAL vì dùng phân công trực tiếp thay cho phòng ban. FR-01 vẫn PARTIAL do thiếu sửa thông tin tài khoản theo ma trận SRS. Chi tiết nghiệm thu còn lại ở NEXT_SESSION_HANDOFF.md.

## SkillPath ADMIN V2.1

| Yêu cầu | Nghiệp vụ triển khai |
|---|---|
| FR-01, UC-15, UC-18 | Tìm theo tên đăng nhập và họ tên, lọc vai trò/trạng thái, phân trang, tạo, sửa họ tên và khóa/mở khóa tài khoản. Tên đăng nhập là định danh cố định. |
| FR-02, UC-16, NFR-01 | ADMIN đổi vai trò của tài khoản khác. Ghi nhật ký vai trò và tăng phiên JWT khi vai trò thay đổi. Khóa hoặc hạ quyền ADMIN khác yêu cầu một ADMIN đang hoạt động và được khóa giao dịch kiểm tra lại. |
| C-03, AC-12, FR-07, FR-15 | Manager cần phân công trực tiếp hợp lệ. Nếu một bên đã có phòng ban, cả hai phải thuộc cùng phòng hoạt động. Các cặp chưa xếp phòng vẫn dùng phân công trực tiếp như nhóm hiện hữu. Phân công còn được lưu khi chuyển phòng, đổi vai trò hoặc khóa tài khoản làm quyền tạm mất hiệu lực. |
| UC-15, UC-16, C-03 | ADMIN tạo, xem, tìm, đổi tên, ngừng hoặc mở lại phòng ban, thêm/chuyển Employee hoặc Manager, và xem lịch sử thay đổi. Tài khoản có phòng ban sau khi đổi vai trò vẫn có thể chuyển phòng. Chỉ ngừng phòng ban khi không còn thành viên. |

SRS đầy đủ, Mini SRS và tài liệu tiêu chí chấp nhận thống nhất về FR-01, FR-02 và phạm vi Manager theo phòng ban hoặc nhóm. Quy tắc nhóm cho tài khoản chưa xếp phòng giữ quyền phân công trực tiếp khi nâng cấp dữ liệu. Phần tổng hợp Dashboard theo từng phòng ban của AC-13 thuộc nghiệm thu Dashboard. Bản ADMIN này dùng phòng ban để giới hạn phạm vi Manager.

Áp dụng `db/16_admin_management.sql` một lần sau các migration hiện hành trước khi chạy backend mới. Cột phòng ban để trống cho tài khoản hiện hữu. Migration giữ nguyên tài khoản, phân công và lịch sử xét duyệt. Kết quả kiểm thử được báo cáo theo môi trường QA.

## SkillPath ADMIN V2.2

| Yêu cầu | Nghiệp vụ triển khai |
|---|---|
| FR-15, UC-12, AC-13, C-03 | Dashboard quản trị hiển thị thống kê tài khoản, phòng ban và phân công. Dashboard HR và Manager bổ sung thống kê năng lực theo phòng ban trong phạm vi hiện tại. Chỉ hồ sơ đã xác nhận được tính vào kỹ năng và Skill Gap. Hàng chờ Manager và HR hiển thị riêng. |
| FR-01, FR-02, UC-15, UC-16, NFR-06 | Nhật ký ADMIN tổng hợp lịch sử tài khoản, phòng ban và phân công trên một API chỉ đọc. Ghi người thực hiện, đối tượng, thời gian và giá trị trước/sau. Các bản ghi V2.1 được giữ ở bảng gốc. Những sự kiện trước đây chưa được ghi, chẳng hạn tạo tài khoản và đổi Manager, bắt đầu có lịch sử từ V2.2. |
| FR-02, NFR-01, NFR-02 | ADMIN có thể thu hồi toàn bộ JWT của tài khoản khác sau xác nhận. Backend tăng `session_version` và lưu sự kiện trong cùng giao dịch. |

SRS đầy đủ nêu AC-13 theo phòng ban. Mini SRS và tài liệu tiêu chí chấp nhận cùng yêu cầu số liệu kỹ năng, Skill Gap, tiến độ và phạm vi quyền. Thống kê Skill Gap dùng vị trí mục tiêu đã lưu có yêu cầu kỹ năng. Tiến độ là trung bình theo lộ trình. Manager phụ trách được đếm theo phân công có hiệu lực. Áp dụng `db/17_admin_activity.sql` sau migration 16.

## HR V2

| SRS | Triển khai |
|---|---|
| FR-03, FR-04, UC-13, UC-14 | Tái sử dụng danh mục Skills và Positions. Khung vị trí tiếp tục kiểm tra cấp 1–5 và kỹ năng trùng. Ngừng hoạt động giữ các tham chiếu và bản chụp Roadmap. |
| FR-06–09, UC-04–06, UC-17 | `/approvals` và `GET /api/approvals/hr` bổ sung bộ lọc và lịch sử hai cấp. HR ghi lý do cho cả hai quyết định. Kỹ năng chỉ vào hồ sơ chính thức sau HR xác nhận. |
| FR-10–12, UC-08–09 | Hồ sơ HR đọc Skill Gap hiện hành, Roadmap đã lưu và tệp minh chứng có kiểm soát quyền. Nhu cầu đào tạo so sánh yêu cầu của vị trí đang hoạt động với `employee_skills` của nhân viên đang hoạt động, tính vị trí hiện tại và vị trí mục tiêu một lần cho mỗi nhân viên. |
| FR-14, UC-11 | `/hr/employees` phân trang phía server, tìm tên và lọc phòng ban, vị trí hiện tại, trạng thái. Tìm theo kỹ năng, cấp độ và chứng chỉ tiếp tục dùng People Search. Chưa có lịch sử dự án. |
| FR-15, UC-12, AC-13 | Dashboard HR tại `/dashboard` lấy tổng hợp theo phòng ban, lọc theo vị trí hiện tại hoặc mục tiêu, xuất CSV chỉ chứa số liệu tổng hợp. Tiến độ với bộ lọc vị trí chỉ tính Roadmap của vị trí đã chọn. |

SRS đầy đủ và Mini SRS cho phép Hội đồng chuyên môn tham gia xác nhận. Phạm vi HR V2 dùng luồng Employee → Manager → HR và không thêm bước ADMIN sau HR. Phân công Manager, chuyển phòng ban và đổi vai trò theo ADMIN V2. Thông báo xét duyệt, chu kỳ định kỳ, phê duyệt chứng chỉ độc lập, cấu hình danh mục loại/cấp độ và lịch sử dự án vẫn là khoảng trống so với SRS đầy đủ. Không có migration mới.

## MANAGER V2

- FR-07–09, UC-05–06, UC-17 và AC-05–07. Phần thuật ngữ của SRS đầy đủ nhắc bước Admin; AC-07 và phạm vi MANAGER V2 dùng HR là bước xác nhận cuối. Mini SRS cho phép Hội đồng chuyên môn; luồng hiện hành giữ HR. Hai tài liệu mô tả thông báo và yêu cầu bổ sung minh chứng. MANAGER V2 lưu nhận xét/lý do qua luồng quyết định hiện có; email xét duyệt và trạng thái yêu cầu bổ sung riêng vẫn là khoảng trống.
- C-03, AC-12. Phạm vi dùng phân công có hiệu lực theo migration 16. Nhân viên bị khóa hoặc bị chuyển khỏi nhóm/phòng phù hợp không còn xuất hiện trong phạm vi Manager. Số nhân viên trong phạm vi và số đang hoạt động do đó trùng nhau theo quy tắc hiện hành.
- FR-10–12, FR-14–15, UC-07–09, UC-11–12. Phân tích theo vị trí hiện tại và mục tiêu đã lưu; các chỉ số Skill Gap dùng cấp chính thức, còn phần trăm lộ trình dùng tiến độ đã lưu. Lịch sử dự án và khuyến nghị vị trí theo ngưỡng SRS vẫn nằm ngoài phần triển khai.

## EMPLOYEE V2

Đối chiếu SRS đầy đủ, Mini SRS, đặc tả use case, tài liệu tiêu chí chấp nhận và tài liệu yêu cầu chuẩn IREB. FR-13 trong SRS và Mini SRS yêu cầu gợi ý theo mức độ phù hợp. Tài liệu IREB quy định **70%** và công thức **100 × số kỹ năng đạt / tổng số kỹ năng yêu cầu**. Cấp chính thức đạt khi bằng hoặc cao hơn cấp yêu cầu. Ngưỡng dùng tỷ lệ chưa làm tròn, với trọng số bằng nhau cho các kỹ năng. Vị trí rỗng không xếp hạng. Với hồ sơ không có kỹ năng chính thức, tỷ lệ bằng 0 cho các khung có yêu cầu. Trường hợp đạt đủ hiển thị 100%. Thứ tự hòa điểm dùng tên rồi ID để kết quả ổn định.

- **FR-05–09, FR-17/18, UC-02–06, UC-17.** Kỹ năng chính thức và lịch sử xét duyệt dùng dữ liệu hiện hữu. Hồ sơ hiện cấp tự đánh giá, Manager đánh giá và cấp HR xác nhận theo từng đề xuất. Evidence được liên kết trong bước chờ Manager. Upload độc lập chưa tạo kỹ năng chính thức.
- **FR-10–13, UC-07–10.** Skill Gap dùng `employee_skills`. Gợi ý khóa học dùng danh mục HR và yêu cầu cấp mục tiêu. Roadmap bảo toàn snapshot và cập nhật tiến độ bằng phiên bản. Vị trí mục tiêu của Dashboard đến từ các Roadmap đã lưu.
- **FR-14, UC-11, C-03.** SRS nêu tìm nhân sự theo lịch sử dự án nhưng không quy định mô hình CRUD. Employee ghi lịch sử của mình. HR tìm theo dự án trong hồ sơ nhân viên hiện hữu. Manager đọc dự án trong hồ sơ có phân công hiệu lực. Migration 18 thêm bảng dự án và bảng liên kết kỹ năng.
- **FR-15, UC-12.** Dashboard Employee hiển thị kỹ năng chính thức, hàng chờ từng cấp, từ chối, minh chứng, vị trí và phát triển. Màn hình dùng hồ sơ cá nhân thật từ MySQL.

Khoảng trống SRS còn lại gồm email xét duyệt (FR-16), chu kỳ đánh giá định kỳ và Hội đồng chuyên môn. Việc xuất hoặc lưu danh sách nhân sự theo UC-11, cấu hình danh mục loại/cấp độ và nghiệm thu hiệu năng, TLS, mã hóa lưu trữ, thời hạn lưu lịch sử vẫn được theo dõi riêng.
