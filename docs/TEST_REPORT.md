# Báo cáo kiểm thử SkillPath

Checkpoint 09-12-2026 trên repo `F:/6DeTai/SkillPath`, baseline a269984. Dùng MySQL QA riêng trên loopback, 6 bảng và 8 kỹ năng mẫu. Runtime dùng Java 25.0.4, biên dịch target Java 21, Spring Boot 4.0.9, Maven 3.10.2, Angular 21.2.25, Node 24.21.0, npm 11.19.0 và MySQL 8.0.46.

| Kiểm tra | Lệnh hoặc thao tác | Kết quả |
|---|---|---|
| Backend baseline | `mvn -B package` | PASS |
| Backend sau sửa | `mvn -B -f <qa-build>/pom.xml package` | PASS. Đóng gói lại trong thư mục tạm sau khi Windows giữ khóa JAR ở target gốc |
| Frontend production | `npm run build` | PASS, CSS app shell vượt ngân sách cảnh báo 1,24 kB ở baseline và 1,34 kB sau bản sửa điều hướng |
| Unit và integration suite trong repo | Maven Surefire, kiểm kê frontend | SKIP. Không có test Maven và Test script Angular tại baseline |
| MySQL | Sáu script SQL, `GET /api/health`, truy vấn dữ liệu QA | PASS, CONNECTED |
| UI với Computer Use | Đăng nhập cả bốn vai trò, dashboard, tạo tài khoản, phân công, nộp Java và Git, Manager duyệt Java, HR xác nhận, tải lại trang Manager, Employee mở URL Admin | PASS cho các thao tác đã nêu |
| Từ chối qua UI | Manager từ chối Angular, HR từ chối Spring Boot | PASS ở lượt chạy lại. Lần đầu từ chối Git qua UI không lưu, nguyên nhân chưa xác nhận. API từ chối Git đã pass |
| API quyền và validation | Login sai, thiếu JWT, Employee gọi API Admin/Approvals, cấp độ 6, thiếu lý do từ chối, xử lý yêu cầu đã từ chối | PASS, lần lượt 401, 401, 403, 400, 400 và 409 |
| API từ chối và dữ liệu | Manager từ chối Git, truy vấn bảng yêu cầu, hồ sơ và lịch sử | PASS. Git REJECTED, Java CONFIRMED_HR cấp 4, ba quyết định được lưu |
| Gửi đồng thời | 12 POST với cùng Employee và kỹ năng; kiểm tra lịch sử qua GET | PASS. 1 HTTP 201, 11 HTTP 409, đúng 1 yêu cầu mới. Chạy lại script lưu trong repo cũng pass |
| Điều hướng responsive | Đổi giữa Danh mục và Kỹ năng của tôi tại 360 px | PASS. Cùng chiều rộng nội dung và vùng hiển thị, các liên kết Employee hoạt động |
| Manager ngoài phạm vi phân công, responsive đầy đủ cho từng màn hình | Chưa chạy | NOT RUN |
| CI GitHub | Workflow có trong nhánh local | BLOCKED. Chờ xử lý credential trước push |

Kiểm tra gửi đồng thời có thể chạy lại với `node scripts/test-concurrent-skill-requests.mjs`. Đặt `SKILLPATH_QA_URL` là URL loopback của frontend proxy hoặc backend, `SKILLPATH_QA_USERNAME`, `SKILLPATH_QA_PASSWORD`, và `SKILLPATH_QA_SKILL_CODE` là mã kỹ năng đang hoạt động chưa có yêu cầu mở của Employee QA. Script tạo một đề xuất QA.

## Kiểm tra sau khi luân chuyển thông tin xác thực

- PASS MySQL 8.0.46 chấp nhận mật khẩu mới của tài khoản SkillPath và từ chối mật khẩu cũ. Backend khởi động với MySQL SkillPath local và trả CONNECTED, với chế độ bootstrap Admin tắt.
- PASS trong MySQL QA riêng. Token Employee được phát hành bằng khóa cũ trả HTTP 401 trên backend cấu hình khóa mới. Token mới trả HTTP 200. Computer Use kiểm tra redirect khi chưa đăng nhập, đăng nhập, tải lại hồ sơ Java 4/5, mở dashboard và đăng xuất.
- PASS khi chạy lại Maven verify, Angular production build và script gửi đề xuất đồng thời. Maven báo chưa có test unit/integration, Angular còn cảnh báo ngân sách CSS 1,34 kB.
- BLOCKED push và CI GitHub. Lịch sử các nhánh remote chứa config IntelliJ cũ. Cần phê duyệt chiến lược làm sạch lịch sử, xác minh lại rồi mới đồng bộ.

## FR-01 và UC-18

Maven verify chạy 1 unit test và 1 integration test HTTP/H2, cả hai đều PASS. Test tích hợp kiểm tra quyền Admin/Employee, khóa đồng thời, audit, việc từ chối JWT cũ sau khóa và sau mở khóa, cùng khả năng đăng nhập lại. Angular production build PASS. Sau khi chạy migration 07 trên MySQL QA, Computer Use xác nhận Admin khóa và mở khóa tài khoản, Employee bị đưa về trang đăng nhập khi phiên cũ bị thu hồi và vào lại được bằng phiên mới. MySQL lưu hai bản ghi audit. Script gửi đề xuất đồng thời tiếp tục PASS.

Bổ sung bảo vệ Admin do SRS chưa quy định tự khóa. Maven verify chạy 7 test (1 unit, 6 integration), tất cả PASS. MySQL 8 QA kiểm tra migration 06 → 07 giữ tài khoản có sẵn và hai Admin khóa chéo chỉ tạo một sự kiện khóa. Computer Use xác nhận Admin không thể bấm tự khóa và vẫn mở khóa được Admin khác. FR-01 vẫn PARTIAL vì còn thiếu sửa thông tin tài khoản.

## Skill Gap và Roadmap

- PASS Maven verify, 13 test, không lỗi. Angular production build PASS.
- PASS migration 01–09 trên MySQL QA mới và HTTP script `scripts/test-roadmap-qa.mjs`.
- PASS phân quyền, cạnh tranh đổi Manager/xét duyệt và quy trình HR xác nhận. PASS tạo lộ trình đồng thời, hai lần cập nhật cùng phiên bản trả 200/409, độc lập kỹ năng chính thức, lịch sử và snapshot.
- BLOCKED browser QA cho cả hai màn hình. Chưa xác minh loading, refresh, bàn phím, desktop hoặc 360 px trong trình duyệt.


## Checkpoint chứng chỉ, Dashboard và Roadmap

| Kiểm thử | Kết quả |
|---|---|
| Maven verify | PASS 15/15, 0 lỗi, 0 bỏ qua. Build xác nhận trên bản sao nguồn tạm vì thao tác repackage trong checkout gặp lỗi đổi tên JAR trên Windows. |
| Angular production build | PASS. |
| MySQL QA | PASS migration 01–11 trên MySQL 8.0 riêng, loopback. Regression Manager → HR → Skill Gap → Roadmap, đồng thời và phiên bản bước. |
| Minh chứng | PASS PDF/PNG unit, HTTP upload PNG, sai MIME/nội dung, quá 5 MiB, quyền theo JWT và phân công, sai liên kết kỹ năng/đề xuất, download đúng bytes, không có bản ghi sau yêu cầu bị từ chối. |
| Dashboard và khóa học | PASS HTTP với số liệu kiểm chứng HR và Manager, gợi ý khớp kỹ năng/cấp, tắt khóa, gán vị trí hiện tại, URL sai và truy cập ngoài scope. |
| Edge + Playwright | PASS HR đăng nhập Tab/Enter, xem Dashboard, tạo vị trí và khóa học ở desktop. PASS Employee 360 px xem Gap, tạo Roadmap, thấy gợi ý, lưu 60%, upload/tải file. PASS Manager 360 px xem đúng một nhân viên. Các trang Employee đã kiểm tra và Dashboard Manager không cuộn ngang toàn trang. |
| Nghiệm thu bổ sung | NOT RUN kiểm tra toàn bộ thứ tự focus, screen reader, mô phỏng mất kết nối MySQL khi đang upload, thử thao tác tải file từ màn hình xét duyệt và kiểm tra thêm viewport. |

Trên MySQL QA mới đã áp dụng migration 01–17, khởi động backend cổng 38088 với Admin QA `qa_admin` và đặt `SKILLPATH_QA_ADMIN_PASSWORD`. Chạy lần lượt `node scripts/test-roadmap-qa.mjs`, `node scripts/test-evidence-qa.mjs`, `node scripts/test-competency-mvp-qa.mjs` và `node scripts/test-hr-v2-qa.mjs`. Các script ghi dữ liệu mẫu, bao gồm phòng ban để kiểm tra luồng HR V2.

Chạy `npm run build` trong frontend trước khi dùng `node scripts/test-mvp-browser-qa.mjs`. Browser test dùng Edge đã cài và đọc đường dẫn gói `playwright-core` từ `SKILLPATH_QA_PLAYWRIGHT`. Có thể cấu hình cổng backend bằng `SKILLPATH_QA_PORT` và đường dẫn thư mục `browser` của bản build bằng `SKILLPATH_QA_WEB_ROOT`.


## Xác minh handoff 10/12/2026

PASS Maven verify 15/15, 0 lỗi, 0 bỏ qua trên bản sao nguồn tạm. PASS Angular production build và git diff --check. Không chạy lại MySQL/Edge trong lượt handoff; giữ bằng chứng PASS từ checkpoint MVP. NOT RUN nâng cấp từ bản sao dữ liệu hiện dùng và kiểm tra bổ sung đã liệt kê ở checkpoint MVP.

## Xác nhận kiểm thử thực tế Google Login và Gmail SMTP/OTP (11/12/2026)

| Luồng | Trạng thái | Nguồn xác nhận và phạm vi |
|---|---|---|
| Google Login bằng tài khoản Google thật | **PASS — người dùng xác nhận** | Người dùng đã trực tiếp kiểm tra và xác nhận hoạt động trên môi trường local. Đây là kết quả kiểm thử thủ công do người dùng cung cấp; chưa có log E2E tự động kèm theo. |
| Gmail SMTP gửi OTP thật | **PASS — người dùng xác nhận** | Người dùng đã trực tiếp kiểm tra và xác nhận hoạt động trên môi trường local. Đây là kết quả kiểm thử thủ công do người dùng cung cấp; chưa có log SMTP/E2E tự động kèm theo. |

**Phân biệt phạm vi:** Trong đợt QA riêng của **HR V2**, hai luồng xác thực trên **không được chạy lại** vì không thuộc phạm vi HR V2. Điều đó **không có nghĩa là chưa từng được kiểm thử hoặc đang lỗi**. Không cần bắt người dùng kiểm thử lại chỉ vì báo cáo của đợt HR V2 ghi "NOT RUN". Ngày trong tiêu đề là ngày xác nhận vào hồ sơ, không khẳng định ngày chạy kiểm thử.

## MANAGER V2 — QA ngày 11/12/2026

Worktree `F:/SkillPath_MANAGER_V2`, nhánh `feature/skillpath-manager-v2`, baseline `7df6193`. Dùng MySQL 8.0.46 QA mới trên loopback cổng 33397 và API cổng 38088. Migration 01–17 áp dụng lên schema QA. Các ca tích hợp tạo dữ liệu thử qua API và đọc kết quả từ MySQL QA.

| Kiểm tra | Kết quả |
|---|---|
| Maven verify | PASS, 35 test, 0 lỗi, 0 bỏ qua. |
| Angular production build | PASS, bundle ban đầu khoảng 351 kB. |
| MySQL QA | PASS migration 01–17 và API CONNECTED. Các kịch bản Roadmap, Evidence, Competency MVP, HR V2 và Manager V2 chạy qua dữ liệu QA. |
| RBAC và phạm vi | PASS 401/403, cô lập giữa Manager, hồ sơ/Skill Gap/chứng chỉ/Roadmap/khóa học ngoài phạm vi, mất quyền sau đổi phân công hoặc chuyển phòng và giới hạn CSV. |
| Đồng thời | PASS hai yêu cầu review Manager cạnh tranh trả 200/409. Đã kiểm chứng đổi phân công đồng thời, xác nhận HR đồng thời và cập nhật phiên bản bước Roadmap. |
| Employee → Manager → HR | PASS từ lúc gửi, chờ Manager, chuyển HR, HR xác nhận, lịch sử hai cấp và từ chối. Hồ sơ và Skill Gap chỉ đổi cấp chính thức sau HR xác nhận. Snapshot Roadmap giữ dữ liệu đã lưu. |
| Thống kê và CSV | PASS số liệu thay đổi theo trạng thái xét duyệt, nhóm phòng ban và vị trí, nhu cầu đào tạo và CSV có lọc/phạm vi. Chuỗi bắt đầu bằng dấu bằng được xuất dạng văn bản. |
| Edge desktop | PASS Manager xét duyệt và lịch sử, HR tạo khung vị trí và khóa học, ADMIN điều hướng và guard. |
| Edge mobile 360 px | PASS Dashboard, hồ sơ, tải minh chứng, Skill Gap, Roadmap, khóa học, báo cáo và CSV của Manager. Hồi quy HR, Employee và ADMIN đã chạy. |
| Git diff và secrets | PASS `git diff --check`. Rà soát theo mẫu credential, JWT và khóa riêng trên các tệp thay đổi; không có mẫu khớp. |
| Google Login và Gmail SMTP thật | PASS theo kiểm thử thực tế trước đây của Nguyễn Hữu Thiện. NOT RUN trong phạm vi QA MANAGER V2. |
| Các mục SRS mở | NOT RUN tải 100 người dùng và 1.000 nhân viên, kiểm tra screen reader. Lịch sử dự án, email xét duyệt, chu kỳ đánh giá, yêu cầu bổ sung minh chứng có trạng thái riêng, gợi ý vị trí theo ngưỡng và thời hạn lưu lịch sử vẫn cần nghiệm thu hoặc triển khai riêng. |

Trong lượt QA, kịch bản Competency MVP còn kỳ vọng Manager bị chặn khi đọc gợi ý khóa học. Đã cập nhật kỳ vọng theo phạm vi phân công và chạy phần ca còn lại. Kịch bản Edge mobile đã sửa bộ chọn cho khóa học chỉ có tiêu đề, rồi chạy lại riêng phần Manager mobile. Các lượt này dùng cùng phiên QA, dữ liệu đã được tạo đúng qua API và trình duyệt.

### Tệp thay đổi

| Khu vực | Tệp |
|---|---|
| Backend | `approval/ApprovalController.java`, `profile/SkillUpdateRequestRepository.java`, `dashboard/HrReportsController.java`, `dashboard/ManagerReportsController.java`, `hr/HrEmployeesController.java`, `people/EmployeeDirectory.java`, `people/ManagerEmployeesController.java`, `position/CourseController.java`, `position/PositionController.java` |
| Angular | `app.routes.ts`, `core/services/approval.service.ts`, `features/approvals/approvals.component.{ts,html}`, `features/dashboard/dashboard.component.{ts,html}`, `features/hr/hr-employees.component.{ts,html}`, `features/manager/manager-report.component.{ts,html}`, `layout/app-shell.component.{ts,html}` |
| Kịch bản QA | `scripts/test-competency-mvp-qa.mjs`, `scripts/test-manager-v2-qa.mjs`, `scripts/test-mvp-browser-qa.mjs` |
| Tài liệu | `docs/API_DOCUMENTATION.md`, `docs/SRS_TRACEABILITY.md`, `docs/TEST_REPORT.md` |
| Migration | Không có thay đổi. |

## EMPLOYEE V2 — 11/12/2026

Đối chiếu worktree `F:\SkillPath_EMPLOYEE_V2`, nhánh `feature/skillpath-employee-v2`, baseline `6e3676a`. Phần triển khai tái sử dụng Profile, My Skills, Evidence, Positions, Skill Gap, Roadmap, Course Catalog và các hồ sơ HR/Manager. Dashboard Employee dùng số liệu hồ sơ được xác nhận và hàng chờ thực tế. Dữ liệu mục tiêu đến từ lộ trình đã lưu. Hồ sơ gộp kỹ năng, chứng chỉ, kinh nghiệm tự khai và dự án. API mới và các đường dẫn Angular được liệt kê trong `API_DOCUMENTATION.md`.

FR-13 dùng công thức số kỹ năng đạt cấp yêu cầu chia tổng số yêu cầu, nhân 100. So sánh tỷ lệ chính xác với 70% rồi mới làm tròn để hiển thị. Chỉ vị trí có khung năng lực đang hoạt động được xếp hạng. FR-14 thêm `employee_projects` và `employee_project_skills`. Migration 18 cấp quyền ghi giới hạn cho hai bảng mới và cột `skill_evidence.request_id`. Các thao tác sửa, xóa dự án yêu cầu phiên bản và kiểm tra quyền sở hữu. Hồ sơ Manager kiểm tra phân công hiện có trước khi đọc.

| Kiểm tra | Kết quả thực tế |
|---|---|
| Maven verify | 35/35 PASS với Mockito Java agent nạp sẵn. Tiến trình QA đang dùng JAR ở lượt đóng gói đầu, nên chạy lại riêng bước `verify -DskipTests` sau khi dừng tiến trình. BUILD SUCCESS. |
| Angular production build | PASS. Cấu hình production gốc, gồm nội tuyến Google Fonts. |
| MySQL 8.0.46 riêng và nâng cấp | PASS. Áp dụng 01–17 rồi 18. So sánh số lượng, ID, mã và tên các kỹ năng đã có trước/sau 18. Không dùng bản sao dữ liệu nghiệp vụ sản xuất. |
| FR-14, RBAC, ownership, IDOR và concurrent writes | PASS. CRUD dự án, dữ liệu ngày và kỹ năng, HR lọc, Manager trong và ngoài phạm vi, Employee khác nhận 404 khi sửa/xóa. Hai cập nhật cùng phiên bản trả 204 và 409. |
| Employee → Manager → HR | PASS. Kiểm tra chặn đề xuất trùng, hai hàng chờ, từ chối và lý do, quyền tải tệp, định dạng và dung lượng, liên kết trước xét duyệt. Kỹ năng chỉ thành chính thức sau HR xác nhận. |
| Gợi ý vị trí, khóa học và Roadmap | PASS. Hồ sơ rỗng, vị trí rỗng, ngừng hoạt động, đạt toàn bộ và dưới ngưỡng. Đề xuất chưa xác nhận không ảnh hưởng kết quả. Khóa học ngừng hoạt động không xuất hiện. Cập nhật Roadmap đồng thời trả 200 và 409, kiểm tra lịch sử và quyền truy cập. |
| Edge desktop và mobile | PASS trên Edge 1440 px và 360 px. Kiểm tra tám trang Employee, độ rộng toàn trang và điều hướng gợi ý vị trí → Skill Gap → Roadmap. |
| Git diff và rà soát secrets | PASS `git diff --check`. Rà soát dòng thêm cho private key, token và thông tin đăng nhập dạng literal, không có kết quả nghi vấn. |
| Google Login và Gmail SMTP/OTP thật | PASS trong kiểm thử trực tiếp trước đó của Nguyễn Hữu Thiện. Không chạy lại trong QA EMPLOYEE V2. |

Bài kiểm tra tích hợp Employee có tại `scripts/test-employee-v2-qa.mjs`. Phạm vi còn lại của SRS được ghi tại `SRS_TRACEABILITY.md`. Kiểm thử MySQL dùng instance riêng. Migration 18 cần được áp dụng trước khi chạy phiên bản backend mới.

## Global UI/UX Royal Violet — 11/12/2026

Phạm vi là Angular trên baseline `dc18e13` của `SkillPath_FINAL`. Truy vết tới FR-01/02 (quản trị), FR-03 (danh mục), FR-05/06 (hồ sơ và minh chứng), FR-07–09 (xét duyệt và lịch sử), FR-10–13 (khung năng lực, Skill Gap, Roadmap và gợi ý), FR-14 (tìm kiếm nhân sự), FR-15/UC-12/AC-13 (dashboard). Các yêu cầu dùng hành vi và tiêu chí trong SRS đầy đủ đã ghi ở `SRS_TRACEABILITY.md`. Đợt giao diện không có chênh lệch nghiệp vụ mới với Mini SRS.

### Nguyên nhân gốc và phần sửa

- `styles.css` chứa một bản sao theme, trong khi `royal-violet.css` chưa được nạp trực tiếp. Các selector cũ bám vào `.field`, `.users-form`, `.my-card` và một số class đời đầu. Angular Emulated Encapsulation giới hạn CSS của từng component vào template tương ứng, nên style được viết cho Skills, Profile hoặc Admin không truyền vào template HR, Manager hay component con tải theo route. `hr.css` chủ yếu tạo bố cục, còn Positions, Course Catalog và Roadmap có CSS cục bộ riêng. Các control thiếu selector hoặc mới có padding vẫn dùng hình thức mặc định.
- `royal-violet-primitives.css` cung cấp control, button, typography, header, filter, bảng, pagination, trạng thái, card và KPI. Lớp cục bộ giữ bố cục theo nhu cầu từng trang.
- Sidebar dùng `IconComponent` và một sprite SVG outline. Mobile có drawer, backdrop, Escape, click ngoài, quản lý focus và menu tài khoản. Entry Hồ sơ cá nhân trùng ở sidebar Employee đã được gộp.
- Dashboard dùng KPI có biểu tượng ở cả bốn vai trò. Admin lấy năm sự kiện mới nhất từ Audit API. HR tổng hợp đề xuất và nhu cầu đào tạo theo vị trí từ API hiện có. Manager có KPI và tiến độ theo nhân viên. Employee có KPI hồ sơ, minh chứng, đề xuất và Roadmap.
- Manager Development, Manager Reports, danh sách nhân viên HR/Manager và Approvals dùng control shared. Phân công Admin hiển thị quy trình, phòng ban, Manager và thời điểm phân công, cùng đường dẫn tới nhật ký đã lọc. Positions, Course Catalog, Skill Gap và Roadmap dùng form, card và trạng thái Royal Violet.
- Native `dialog[spModal]` dùng cho Approvals, Skills và luồng xác nhận trong Projects, Positions và Course Catalog. Các màn hình quản trị vốn xác nhận ngay trong dòng giữ hình thức inline cùng control shared.

### Màn hình đã audit

| Phạm vi | Route và màn hình |
| --- | --- |
| Authentication | `/login`, `/forgot-password` |
| ADMIN | `/admin/dashboard`, `/admin/users`, `/admin/departments`, `/admin/manager-assignments`, `/admin/audit`, `/admin/security`, `/skills`, `/profile` |
| HR | `/dashboard`, `/approvals`, `/hr/employees`, `/hr/training`, `/people-search`, `/positions` gồm Course Catalog và gán vị trí, `/skills`, `/profile` |
| MANAGER | `/dashboard`, `/manager/employees`, `/manager/employees/:id`, `/manager/development`, `/manager/reports`, `/approvals`, `/profile`, `/people-search` và `/skills` theo route hiện có |
| EMPLOYEE | `/dashboard`, `/profile`, `/skills`, `/my-skills` gồm lịch sử xét duyệt, `/evidence`, `/projects`, `/positions` (Skill Gap), `/roadmap`, `/job-recommendations` |

Các module SRS được kiểm kê theo route và component ghép, bao gồm nhật ký và bảo mật quản trị, xét duyệt nhiều bước, đào tạo theo khoảng thiếu, dự án, minh chứng, lịch sử tiến độ và gợi ý vị trí.

### Kết quả xác minh

| Kiểm tra | Kết quả |
| --- | --- |
| Production build và budget | PASS, 366,16 kB ban đầu, 98,92 kB estimated transfer, dưới warning 500 kB. Không phát sinh cảnh báo budget component. |
| Edge desktop, tablet và mobile | PASS mở trang, điều hướng, icon, phản hồi API và cuộn trang ở 1920, 1440, 1280, 768, 390 và 360 px. Tổng 222 tổ hợp trang và kích thước. Đã kiểm tra trực tiếp ảnh của các finding chính. |
| Tương tác Edge | PASS 9/9 ở 360 px. Sidebar cả bốn vai trò, Escape, click ngoài, trả focus, phân công Admin và nhật ký, thêm trường và dialog HR, lọc/bảng/CSV và dialog Manager, loading/lỗi/thử lại, tải minh chứng và Skill Gap Employee. Lượt xác minh cuối chờ Angular cập nhật DOM và focus trước khi đọc trạng thái. |
| Hồi quy API trên MySQL QA | PASS Roadmap, Competency MVP, HR V2, Manager V2 và Employee V2. Dữ liệu tách riêng trên loopback. Bản Evidence QA cũ trả 409 khi gắn file vào đề xuất đã duyệt, phù hợp ràng buộc hiện tại. Bộ Employee V2 PASS upload, tải/ownership, gắn đề xuất đang chờ và từ chối gắn sau khi duyệt. |
| Maven | SKIP `verify` vì phạm vi chỉ thay Angular và tài liệu. Backend baseline được đóng gói để khởi động API QA. |
| Google Login và Gmail OTP thật | NOT RUN trong lượt UI. Bản QA dùng tài khoản mật khẩu cách ly, kiểm tra giao diện Login và Quên mật khẩu. Chủ dự án đã kiểm thử Google/Gmail thật trước lượt này. |
| npm audit | 0 mục ở runtime với `--omit=dev`. Toàn bộ cây có 14 moderate và 1 high (`tar` gián tiếp trong toolchain cài đặt/build), 0 critical. Giữ lockfile và các major version hiện hữu. |
| Hỗ trợ tiếp cận | Đã kiểm tra bàn phím cho đăng nhập, nút menu, Escape và trả focus dialog, cùng nhãn và trạng thái hiển thị. NOT RUN screen reader toàn bộ màn hình. |
| Git và rà soát secrets | PASS `git diff --check` và rà soát chữ ký khóa riêng, token và key trong 39 tệp giao việc. Checkout làm việc ở nhánh cục bộ `refinement/global-royal-violet`. |

### Bằng chứng và trạng thái review

Ảnh BEFORE và AFTER nằm ngoài source trong `SkillPath-UI-Evidence`. Ảnh baseline gồm 17 màn hình chính ở 1440 px. Ảnh cập nhật gồm các màn hình tương ứng ở 1440 và 360 px, sidebar mobile, dialog và các trạng thái Manager. Chỉ tài khoản và dữ liệu QA xuất hiện trong ảnh. `before.json`, `after.json` và log tương tác là ma trận kiểm tra. Danh sách đường dẫn và KPI, icon mapping, quy ước component nằm ở [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Chênh lệch với baseline nằm trong Git diff của checkout giao việc và danh sách file đi kèm bằng chứng QA.

Sẵn sàng review cục bộ. Chưa tạo commit hay PR. Hồi quy Google Login và Gmail OTP thật nằm ngoài lượt QA cách ly này.

### Tệp thay đổi

- `backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java`
- `backend/src/main/java/com/skilldevelopment/hr/HrEmployeesController.java`
- `backend/src/main/java/com/skilldevelopment/people/EmployeeDirectory.java`
- `backend/src/main/java/com/skilldevelopment/people/EmployeeProjects.java`
- `backend/src/main/java/com/skilldevelopment/people/ManagerEmployeesController.java`
- `backend/src/main/java/com/skilldevelopment/people/MyProjectsController.java`
- `backend/src/main/java/com/skilldevelopment/position/CourseController.java`
- `backend/src/main/java/com/skilldevelopment/position/PositionController.java`
- `backend/src/main/java/com/skilldevelopment/position/PositionService.java`
- `backend/src/main/java/com/skilldevelopment/profile/EmployeeDashboardController.java`
- `backend/src/main/java/com/skilldevelopment/profile/MySkillModels.java`
- `db/18_employee_projects.sql`
- `docs/API_DOCUMENTATION.md`
- `docs/REQUIREMENTS_TRACEABILITY.md`
- `docs/SRS_TRACEABILITY.md`
- `docs/TEST_REPORT.md`
- `frontend/src/app/app.routes.ts`
- `frontend/src/app/core/models/my-skill.model.ts`
- `frontend/src/app/features/dashboard/dashboard.component.html`
- `frontend/src/app/features/dashboard/dashboard.component.ts`
- `frontend/src/app/features/employee/employee.css`
- `frontend/src/app/features/employee/employee.models.ts`
- `frontend/src/app/features/employee/job-recommendations.component.ts`
- `frontend/src/app/features/employee/project-summary.component.ts`
- `frontend/src/app/features/employee/projects.component.html`
- `frontend/src/app/features/employee/projects.component.ts`
- `frontend/src/app/features/evidence/employee-evidence.component.ts`
- `frontend/src/app/features/evidence/evidence.component.ts`
- `frontend/src/app/features/hr/hr-employees.component.html`
- `frontend/src/app/features/hr/hr-employees.component.ts`
- `frontend/src/app/features/my-skills/my-skills.component.html`
- `frontend/src/app/features/my-skills/my-skills.component.ts`
- `frontend/src/app/features/positions/positions.component.html`
- `frontend/src/app/features/positions/positions.component.ts`
- `frontend/src/app/features/profile/profile.component.html`
- `frontend/src/app/features/profile/profile.component.ts`
- `frontend/src/app/features/roadmap/roadmap.component.ts`
- `frontend/src/app/layout/app-shell.component.html`
- `frontend/src/app/layout/app-shell.component.ts`
- `scripts/test-employee-v2-qa.mjs`

## SRS Completion ngày 11/12/2026

Worktree `F:/SkillPath_SRS_COMPLETION`, nhánh `feature/skillpath-srs-completion`, baseline `9b9d938`. MySQL 8.0.46 QA chạy ở loopback cổng 43397. API QA ở 38088, 38089 và 39127. SMTP giả lập ở 34201, chỉ nhận các địa chỉ `.invalid`. Dữ liệu và ảnh kiểm thử nằm trong thư mục QA bỏ qua Git.

| Kiểm tra | Kết quả thực tế |
| --- | --- |
| Maven `verify` | PASS. 36 test, 0 lỗi, 0 bỏ qua. Biên dịch đích Java 21 và đóng gói Spring Boot. |
| Angular production build và bundle budget | PASS. Initial 367,32 kB, truyền ước tính 99,19 kB. Budget cảnh báo 500 kB, lỗi 1 MB. |
| MySQL schema mới | PASS. Áp dụng migration 01–23 theo thứ tự. |
| Nâng cấp từ 18 có dữ liệu | PASS. Đối chiếu bản ghi đề xuất, hai quyết định trước đó, kỹ năng chính thức, metadata và hàm băm bytes tệp, lịch sử dự án và liên kết kỹ năng trước/sau migration 19–23. |
| Quyền DB tối thiểu | PASS. Đọc quyền runtime từ MySQL QA cho các bảng mới. Quyền xóa chỉ dùng với bộ lọc cá nhân. |
| Employee → Manager → HR, Evidence regression | PASS. Roadmap, Evidence, competency MVP, HR V2 và Manager V2 qua trên MySQL QA. 409 sau Manager chuyển HR hoặc sau HR xác nhận. Kiểm tra IDOR và dữ liệu trước/sau khi gắn thất bại. |
| Bổ sung minh chứng | PASS. Cả hai cấp, lý do, gửi lại đúng bước, lịch sử, quyền, hai lần chuyển trạng thái đồng thời và KPI có scope. |
| FR-16 SMTP giả lập và hai worker | PASS. SMTP trả 451 rồi 250, backoff quan sát ít nhất 15 giây. Kiểm tra khóa chống trùng và một lần nhắc cho nhân viên chưa hoàn thành. Fixture có lease hết hạn thành UNKNOWN. Fixture lỗi ở lần thứ tư thành FAILED và có lịch sử lỗi. |
| BR-07 chu kỳ | PASS. Khởi tạo, ngày, trùng, phạm vi, danh sách chưa đánh giá, lịch sử và hoàn tất từ đánh giá thật. Cấp chính thức giữ nguyên. |
| UC-11 People Search và CSV | PASS. Lọc kết hợp, phân trang, CSV chống công thức, ownership tiêu chí, phạm vi sau phân công lại. |
| FR-04 | PASS. Mô tả cấp do HR chỉnh, đọc được từ Employee, mã cấp 1–5 giữ ổn định. |
| Employee V2 trên schema đã nâng cấp | PASS. Chạy `test-employee-v2-qa.mjs` qua API 39127 với schema nâng cấp. Bao gồm dự án, Evidence, xét duyệt, FR-13, gợi ý khóa học và Roadmap. |
| Edge và Royal Violet | PASS. 57 tổ hợp màn hình và kích thước, đủ ADMIN/HR/MANAGER/EMPLOYEE tại 1440, 768, 360 px. Kiểm tra tìm kiếm/lưu/CSV, KPI và danh sách chưa đánh giá, ngày chu kỳ theo múi giờ Việt Nam, Escape và trả focus, tải và gửi lại minh chứng, chỉnh đề xuất đã bị từ chối. |
| Google Login và Gmail SMTP/OTP thật | SKIP trong lượt này. Chủ dự án đã trực tiếp xác minh PASS trước đó. Kiểm thử tự động khôi phục mật khẩu vẫn qua trong Maven. |
| `npm audit` | Rà soát đủ 15 phát hiện ở cây dev, gồm 14 moderate và 1 high từ `tar@7.5.24` qua Angular CLI/pacote và node-gyp. `npm audit --omit=dev` trả 0. Manifest và lockfile giữ nguyên. |
| Git diff và bí mật | PASS. `git diff --check`, kiểm tra mẫu bí mật trong tệp thay đổi và tệp mới, đối chiếu migration 01–18. |
| Thời hạn lưu giữ 2 năm, SLA email 5 phút, TLS, mã hóa lưu trữ, tải và screen reader | NOT RUN trong môi trường triển khai. Kiểm tra snapshot và dữ liệu hiện hữu chỉ chứng minh bảo toàn dữ liệu khi nâng cấp. |

Ảnh Edge trong `backend/target/srs-qa/screenshots/` gồm `people-search-desktop.png`, `assessment-cycles-desktop.png`, `request-evidence-desktop.png` và `evidence-employee-mobile.png`. Các ảnh dùng dữ liệu QA giả.

Nhánh sẵn sàng review thay đổi. Truy vết các điểm chưa chốt trong [SRS Traceability](SRS_TRACEABILITY.md) và [Requirements Traceability](REQUIREMENTS_TRACEABILITY.md). Hướng mở rộng module nằm ở [V3 Foundation](V3_FOUNDATION.md).

### Tệp thay đổi của đợt SRS Completion

- `backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java`
- `backend/src/main/java/com/skilldevelopment/approval/ApprovalModels.java`
- `backend/src/main/java/com/skilldevelopment/approval/ReviewDecision.java`
- `backend/src/main/java/com/skilldevelopment/approval/SkillRequestReview.java`
- `backend/src/main/java/com/skilldevelopment/approval/SkillRequestReviewRepository.java`
- `backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java`
- `backend/src/main/java/com/skilldevelopment/assessment/AssessmentCycles.java`
- `backend/src/main/java/com/skilldevelopment/assessment/AssessmentReminders.java`
- `backend/src/main/java/com/skilldevelopment/dashboard/CompetencyDashboardController.java`
- `backend/src/main/java/com/skilldevelopment/dashboard/DepartmentCompetencyService.java`
- `backend/src/main/java/com/skilldevelopment/dashboard/ManagerReportsController.java`
- `backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java`
- `backend/src/main/java/com/skilldevelopment/notification/NotificationDelivery.java`
- `backend/src/main/java/com/skilldevelopment/notification/NotificationOutbox.java`
- `backend/src/main/java/com/skilldevelopment/notification/NotificationWorker.java`
- `backend/src/main/java/com/skilldevelopment/people/PeopleSearchRepository.java`
- `backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java`
- `backend/src/main/java/com/skilldevelopment/people/PeopleSearchService.java`
- `backend/src/main/java/com/skilldevelopment/position/PositionService.java`
- `backend/src/main/java/com/skilldevelopment/profile/EmployeeDashboardController.java`
- `backend/src/main/java/com/skilldevelopment/profile/MySkillController.java`
- `backend/src/main/java/com/skilldevelopment/profile/MySkillModels.java`
- `backend/src/main/java/com/skilldevelopment/profile/SkillRequestStatus.java`
- `backend/src/main/java/com/skilldevelopment/profile/SkillUpdateRequest.java`
- `backend/src/main/java/com/skilldevelopment/skill/SkillTaxonomyController.java`
- `backend/src/main/resources/application.properties`
- `backend/src/test/java/com/skilldevelopment/approval/ManagerScopeTest.java`
- `backend/src/test/java/com/skilldevelopment/people/PeopleSearchServiceTest.java`
- `db/19_workflow_notifications.sql`
- `db/20_evidence_supplements.sql`
- `db/21_people_search_filters.sql`
- `db/22_assessment_cycles.sql`
- `db/23_skill_taxonomy_descriptions.sql`
- `docs/API_DOCUMENTATION.md`
- `docs/DESIGN_SYSTEM.md`
- `docs/REQUIREMENTS_TRACEABILITY.md`
- `docs/SRS_TRACEABILITY.md`
- `docs/TEST_REPORT.md`
- `docs/V3_FOUNDATION.md`
- `frontend/src/app/app.routes.ts`
- `frontend/src/app/core/models/approval.model.ts`
- `frontend/src/app/core/models/my-skill.model.ts`
- `frontend/src/app/core/services/approval.service.ts`
- `frontend/src/app/core/services/my-skill.service.ts`
- `frontend/src/app/features/approvals/approvals.component.html`
- `frontend/src/app/features/approvals/approvals.component.ts`
- `frontend/src/app/features/assessment/assessment-cycles.component.html`
- `frontend/src/app/features/assessment/assessment-cycles.component.ts`
- `frontend/src/app/features/dashboard/dashboard.component.html`
- `frontend/src/app/features/dashboard/dashboard.component.ts`
- `frontend/src/app/features/evidence/employee-evidence.component.ts`
- `frontend/src/app/features/hr/hr-api.ts`
- `frontend/src/app/features/hr/hr-employees.component.html`
- `frontend/src/app/features/hr/hr-reports.component.html`
- `frontend/src/app/features/hr/hr-reports.component.ts`
- `frontend/src/app/features/manager/manager-report.component.html`
- `frontend/src/app/features/manager/manager-report.component.ts`
- `frontend/src/app/features/my-skills/my-skills.component.css`
- `frontend/src/app/features/my-skills/my-skills.component.html`
- `frontend/src/app/features/my-skills/my-skills.component.ts`
- `frontend/src/app/features/people-search/people-search-polish.css`
- `frontend/src/app/features/people-search/people-search.component.html`
- `frontend/src/app/features/people-search/people-search.component.ts`
- `frontend/src/app/features/positions/positions.component.html`
- `frontend/src/app/features/positions/positions.component.ts`
- `frontend/src/app/features/skills/skill-taxonomy.component.ts`
- `frontend/src/app/features/skills/skills-page.component.html`
- `frontend/src/app/features/skills/skills-page.component.ts`
- `frontend/src/app/layout/app-shell.component.html`
- `frontend/src/app/layout/app-shell.component.ts`
- `README.md`
- `scripts/test-evidence-qa.mjs`
- `scripts/test-srs-completion-qa.mjs`

## PR #14 kiểm tra thời hạn gửi nhắc chu kỳ

Checkpoint b1566d7 trên nhánh feature/skillpath-srs-completion. Lệnh mục tiêu là mvn -o -f backend/pom.xml -Dtest=CycleReminderDeliveryTest test. Kết quả PASS 6/6, không lỗi và không bỏ qua. Test gọi worker với H2 trong bộ nhớ ở chế độ MySQL và JavaMailSender giả lập.

| Ca kiểm thử | Kết quả thực tế |
| --- | --- |
| Chu kỳ còn mở vào ngày kết thúc theo Asia/Ho_Chi_Minh | Một lần gửi, outbox chuyển SENT |
| Chu kỳ đã kết thúc | Không gọi SMTP, outbox chuyển SKIPPED |
| Chu kỳ chưa mở | Không gọi SMTP, outbox chuyển SKIPPED |
| Employee đã hoàn thành đánh giá sau khi tạo bản ghi nhắc | Không gọi SMTP, outbox chuyển SKIPPED |
| Worker bật lại với lần thử đang chờ từ trước khi chu kỳ đóng | Không gọi SMTP trong hai lượt worker liên tiếp, outbox chuyển SKIPPED |
| SMTP lỗi tạm thời trong chu kỳ đang mở | Outbox giữ PENDING, có lịch thử lại và lưu SMTP_ERROR |

Surefire ghi bằng chứng vào backend/target/surefire-reports/com.skilldevelopment.notification.CycleReminderDeliveryTest.txt. git diff --check PASS. Browser QA được bỏ qua vì frontend nằm ngoài phạm vi thay đổi. Quy tắc tính hoàn thành tạm thời vẫn dựa trên ít nhất một đánh giá kỹ năng hợp lệ do Manager ghi trong chu kỳ.


## Skill Matrix V3.1 — 11/12/2026

Worktree `F:/SkillPath_V3_SKILL_MATRIX`, branch `feature/skillpath-v3-skill-matrix`, baseline `1ec8eea`, working tree sạch lúc bắt đầu. Dữ liệu QA nằm trong `backups/matrix-qa/` được Git bỏ qua. API loopback cổng 38131, MySQL 8.0.46 loopback cổng 44331. Môi trường Windows, Intel Core i5-12450H (12 luồng), RAM khoảng 8 GiB, JDK 25.0.4 chạy build Java target 21, Node 24.21.0. Áp dụng đủ migration 01–23 vào instance QA. Module đọc schema hiện hành.

| Kiểm tra | Kết quả |
| --- | --- |
| Maven verify | PASS. 45 test, 0 lỗi, 0 bỏ qua. |
| Angular production build | PASS. Initial bundle 371.64 kB, dưới ngưỡng cảnh báo 500 kB và giới hạn lỗi 1 MB. Lazy chunk Skill Matrix 22.47 kB. |
| MySQL integration, RBAC và IDOR | PASS. ADMIN chỉ nhận tổng hợp. HR xem phạm vi doanh nghiệp. Manager giới hạn theo view phân công. Employee bị chặn API doanh nghiệp và dùng API hồ sơ cá nhân. Hồ sơ Manager ngoài phạm vi trả 404. Kiểm tra khóa tài khoản, đổi phòng, phân công lại và đọc đồng thời khi đổi phân công. |
| Giá trị và công thức | PASS. Ngưỡng 1–5, bằng và dưới ngưỡng, trạng thái chưa xác nhận, cấp chính thức sau HR duyệt, đề xuất đang chờ hai cấp, không có người/kỹ năng, mẫu số toàn bộ filter, xếp hạng thiếu hụt, khung vị trí, không có vị trí và khóa học phù hợp. |
| Phân trang và CSV | PASS. Tie-breaker theo ID, lọc kết hợp, drill-down đạt/chưa đạt, summary giữ nguyên qua trang, giới hạn phạm vi CSV. Unit test kiểm tra quote, dấu phẩy, xuống dòng và tiền tố công thức. |
| Regression SRS Completion | PASS. Evidence và các bước xét duyệt, kiểm tra đồng thời, FR-13, People Search, scope CSV, chu kỳ và taxonomy. Script hồi quy chạy bản sao trong thư mục QA với cổng đã đổi. |
| Regression Skill Gap và Roadmap | PASS. Giữ trạng thái chính thức, gợi ý và phạm vi, snapshot, idempotency, cập nhật tiến độ đồng thời và lịch sử. Fixture được đặt tên riêng. Assertion vị trí ngừng hoạt động kiểm tra đúng ID fixture để dùng chung instance QA. |
| Google Login và Gmail SMTP/OTP thật | SKIP trong lượt này. PASS theo kiểm thử thực tế trước đây của chủ dự án. |
| Email thông báo nghiệp vụ | SKIP trong lượt này. Baseline đã qua SMTP giả lập. Gửi thật chưa nghiệm thu. Worker tắt trong QA V3.1. |

### Kế hoạch truy vấn

Bộ dữ liệu tổng hợp gồm 1.000 nhân viên, 100 kỹ năng, 45.455 cặp xác nhận và 9.000 cặp yêu cầu vị trí. EXPLAIN ANALYZE của câu lệnh coverage cuối ghi 314 ms ở nút ngoài cùng. Kế hoạch dùng `uq_employee_skill` để đọc trung bình 45,5 cấp xác nhận mỗi người rồi tổng hợp theo kỹ năng. So sánh xen kẽ hai lượt trên truy vấn coverage tương đương ghi 891–992 ms với JOIN mặc định và 308–315 ms với thứ tự join theo tập bản ghi chính thức. Truy vấn tổng hợp vị trí đo 76,6 ms, trang 25 nhân viên đo 6,58 ms trên lượt EXPLAIN riêng. Kế hoạch vị trí dùng khóa chính yêu cầu vị trí và index duy nhất Employee–Skill. Bảng trang có sắp xếp tên và ID. Kết quả đo chỉ mô tả môi trường QA và câu truy vấn được đo.


Mười request HR tuần tự sau hai lượt làm nóng trên trang 25 × 30 đo 415, 415, 367, 426, 440, 418, 401, 410, 429 và 398 ms, tính đến lúc đọc xong JSON. Median 415 ms. PASS đối chiếu summary giữa trang đầu, trang cuối, kích thước 25/100 và trang cột. PASS xuất đúng 100.000 ô với 1.000 dòng Employee, trả 422 khi vượt giới hạn.

### Edge và bằng chứng

PASS với ADMIN, HR, MANAGER và EMPLOYEE ở 1440, 768, 360 px. Kiểm tra trên bản build production qua Edge headless. Bao gồm biểu tượng sidebar, KPI từ API, bộ lọc, cuộn ngang trong vùng bảng, sticky header, focus bàn phím, drill-down, mở hồ sơ và khôi phục bộ lọc, tải CSV, trạng thái rỗng và lỗi API mô phỏng. Ma trận cá nhân dùng Skill Gap theo vị trí hiện tại. Tám ảnh desktop và mobile trong `backups/matrix-qa/screenshots/` với tiền tố `admin`, `hr`, `manager`, `employee`. Kế hoạch chi tiết trong `backups/matrix-qa/explain-coverage-final.log`, `explain-position.log` và `explain-page.log`.

### Tệp thay đổi và bàn giao

- Backend `matrix/` gồm `MatrixController.java`, `MatrixService.java`, `MatrixRepository.java`, `MatrixModels.java`, `MatrixCalculation.java` và `MatrixCsv.java`. Kiểm thử gồm `MatrixCalculationTest.java`.
- Angular `features/skill-matrix/` gồm `matrix.models.ts`, `matrix-api.service.ts`, `matrix-grid.component.ts`, `matrix-page.component.ts`, `matrix-page.component.html` và `personal-matrix.component.ts`.
- Angular tích hợp qua `app.routes.ts`, `layout/app-shell.component.html`, `layout/app-shell.component.ts`, `positions.component.ts`, `positions.component.html` và `public/icons/outline.svg`.
- QA gồm `scripts/test-skill-matrix-qa.mjs` và `scripts/test-skill-matrix-browser-qa.mjs`.
- Tài liệu gồm `API_DOCUMENTATION.md`, `TEST_REPORT.md`, `DESIGN_SYSTEM.md`, `V3_FOUNDATION.md` và `SKILL_MATRIX.md`.

Sẵn sàng review trên worktree. Baseline và nhánh giữ nguyên. Tệp QA, ảnh và EXPLAIN dùng dữ liệu giả và nằm ngoài Git. Kiểm tra `git diff --check`, khoảng trắng của các tệp mới và scan mẫu credential trên tất cả tệp thay đổi.


## Skill Matrix V3.1 — nghiệm thu giao diện ngày 12/12/2026

Nhánh `feature/skillpath-v3-skill-matrix`, baseline `1ec8eea`. Kiểm tra trên bản production qua Edge với API và MySQL QA tách riêng. Ảnh trước dùng bản build trước khi sửa và dữ liệu QA tái hiện finding thực tế do chủ dự án ghi nhận. QA bảo toàn backend và migration 01–23. Smoke test chỉ tập trung vào các phần giao diện và dữ liệu seed vừa thay đổi.

### Kết quả xử lý

- Windows PowerShell 5.1 dùng ASCII mặc định cho pipe tới chương trình native. Từ tệp SQL UTF-8, cùng chuỗi `Cấp 1` vào MySQL dưới dạng `C?p 1` (hex `433F702031`). MySQL dùng `utf8mb4_unicode_ci` cho bảng taxonomy, JDBC dùng UTF-8, Spring trả JSON và Angular hiển thị nội dung nhận được. Migration 23 đặt mô tả seed bằng chuỗi rỗng. Đây là nguồn của thông báo trống trên cả năm cấp ở bản trước.
- Script sửa seed chạy tùy chọn sau migration 23. Preview không đổi dữ liệu. Chế độ áp dụng yêu cầu cờ phiên, kiểm tra UTF-8, so byte nhãn và bỏ qua bản ghi có lịch sử HR, mô tả đã điền hoặc nhãn ngoài mẫu. Kiểm tra QA tái hiện nhãn lỗi, giữ cấp có lịch sử HR, chạy hai lần và xác minh tiếng Việt qua API/UI. Thao tác trên database chính do chủ dự án quyết định sau khi xem preview. Xem [hướng dẫn sửa taxonomy](SKILL_TAXONOMY_REPAIR.md).
- Guide dùng `SkillLevelGuideComponent` chung trong danh mục, hồ sơ kỹ năng, Skill Gap, xét duyệt và chu kỳ. Dữ liệu đến từ taxonomy, gồm cả nhãn và mô tả tùy chỉnh của HR. Guide thu gọn mặc định, có chỉ báo cấp, biểu tượng và hỗ trợ Enter/Space.
- KPI rủi ro có trạng thái chưa chọn phạm vi, chưa đủ dữ liệu và không có cảnh báo. Hai nhóm 0/1 người đạt có số lượng và màu phân biệt sau khi phân tích. Tỷ lệ dùng dấu phẩy thập phân theo locale Việt Nam. Tổng quan, từng kỹ năng, nhóm bao phủ thấp, phân bố rủi ro và nhu cầu đào tạo có thanh dữ liệu CSS. Ví dụ QA Java có ba đoạn tỷ lệ bằng nhau cho một người đạt, một dưới ngưỡng và một chưa xác nhận.
- Giảm khoảng cách giữa các card bằng cách bỏ margin chồng lên grid gap. Lịch sử xét duyệt và minh chứng có disclosure và focus Royal Violet. Nút xem tệp minh chứng trong bảng giữ nguyên từ trên mobile. Bảng bao phủ có nhắc cuộn ngang trên màn hình nhỏ.

### Tệp thay đổi đợt nghiệm thu

- Matrix và shared UI gồm `matrix-page.component.ts`, `matrix-page.component.html`, `coverage-bar.component.ts`, `skill-level-guide.component.ts` và `royal-violet-primitives.css`.
- Điểm tích hợp gồm `skill-taxonomy.component.ts`, `skills-page.component.html`, `positions.component.ts`, `positions.component.html`, `my-skills.component.html`, `approvals.component.html` và `evidence.component.ts`.
- Repair và kiểm thử gồm `db/repairs/skill_taxonomy_seed.sql`, `scripts/test-skill-taxonomy-seed-qa.mjs` và `scripts/test-skill-matrix-visual-qa.mjs`.
- Tài liệu gồm `README.md`, `docs/SKILL_TAXONOMY_REPAIR.md`, `docs/DESIGN_SYSTEM.md` và `docs/TEST_REPORT.md`.


### Xác minh cuối

| Kiểm tra | Kết quả |
| --- | --- |
| Angular production build | PASS. Initial bundle 373,83 kB, dưới ngưỡng cảnh báo 500 kB. |
| Repair MySQL 8.0.46 và round-trip | PASS. Preview 0 thay đổi, 6 seed hợp lệ được cập nhật trên fixture, lần áp dụng tiếp theo 0 thay đổi. Nhãn có lịch sử HR bị loại khỏi sửa. Edge hiển thị nguyên văn dấu tiếng Việt và nội dung HR tùy chỉnh. |
| Edge 1440 / 768 / 360 | PASS. ADMIN, HR, MANAGER, EMPLOYEE và các màn hình People Search, Assessment Cycles, Skill Taxonomy, Evidence Supplementation, Approval History. Kiểm tra thao tác bàn phím, focus dialog khi Escape, số liệu thanh bao phủ, KPI chưa chọn / thiếu dữ liệu / không có cảnh báo, loading và lỗi API. |
| Nút minh chứng ở 360 px | PASS. Bản cũ ngắt chữ và cao trên 64 px, bản sửa giữ một dòng và cao tối đa 48 px. Bảng tiếp tục cuộn ngang trong vùng của nó. |

Ảnh ở `backups/matrix-qa/visual-acceptance/`. Các cặp trước/sau gồm `admin-guide`, `admin-unselected`, `admin-analysis`, `approval-evidence-button` và `employee-history-evidence`. Bộ sau sửa còn có ảnh ma trận HR, Manager, Employee, taxonomy HR, People Search, Assessment Cycles và dialog xét duyệt. Ảnh trước ở QA tái hiện dữ liệu lỗi, không phải ảnh của localhost chính.

## Project Staffing V3.2

Ngày 12/12/2026, worktree `F:\SkillPath_V3_PROJECT_STAFFING`, nhánh `feature/skillpath-v3-project-staffing`, baseline `2a0b140` sau PR #15. MySQL QA 8.0.46 dùng cổng 34132. API Staffing QA dùng cổng 38132, đợt hồi quy Roadmap dùng thêm cổng QA 38133. Chạy bằng tài khoản và dữ liệu tổng hợp dành riêng cho QA.

| Kiểm tra | Kết quả |
| --- | --- |
| Maven `mvn -B verify` | PASS. 50 test, 0 failure, 0 error, 0 skipped. |
| Angular `npm run build` | PASS. Initial bundle 375,14 kB. |
| MySQL cài mới 01–24 | PASS. Tạo đủ tám bảng Staffing và backend chạy trên schema sạch. |
| MySQL nâng cấp 23 → 24 | PASS. Đối chiếu trước/sau giữ Employee, phòng ban, cấp kỹ năng chính thức, yêu cầu vị trí và lịch sử dự án tự khai trên mẫu QA. Tám bảng Staffing được tạo trống. |
| Staffing API | PASS. Vòng đời, mã duy nhất, cấp 1–5, yêu cầu trùng/rỗng, snapshot vị trí, điểm 100%/50%/0% và thứ tự đồng điểm, shortlist, đề xuất, lý do ngoại lệ, ngày, workload, giới hạn suất, quyền từng vai trò và lịch sử. |
| Giao dịch đồng thời | PASS. Hai HR lấy suất cuối, hai dự án tranh phân bổ cùng Employee, đóng dự án trong lúc phân công, khóa Employee, đổi Manager trong lúc đề xuất và hai HR sửa cùng assignment. Sau các ca cạnh tranh, SQL xác minh 0 vai trò vượt số suất, 0 đỉnh workload vượt 100% và mỗi assignment hoàn thành có một bản ghi lịch sử. |
| Hồi quy | PASS. Skill Matrix, People Search, Project History, Skill Gap, Roadmap, FR-13, approval, JWT, RBAC, Evidence và Assessment Cycles. Chạy kịch bản Roadmap gồm Position Framework trên schema QA mới. |
| Edge 1440 / 768 / 360 px | PASS. ADMIN, HR, MANAGER, EMPLOYEE với Angular production và API thật. Xác minh sidebar/icon, bộ lọc, nội dung và cấp kỹ năng, thẻ/phân bổ, modal và focus khi Escape, vùng lịch sử và nguồn chỉ đọc. Gửi yêu cầu trùng phân bổ qua form, nhận và hiển thị lỗi backend. |
| Google Login, Gmail SMTP/OTP trực tiếp và email Staffing | NOT RUN trong V3.2. Kết quả Google Login và Gmail SMTP/OTP thực tế trước đó do chủ dự án xác nhận tại mục 11/12/2026. Email nghiệp vụ thật chưa được nghiệm thu. |

### Kế hoạch truy vấn và thời gian đo

`EXPLAIN ANALYZE` dùng kế hoạch SQL xếp hạng thực tế. Trên mẫu QA, MySQL tạo tập ứng viên trước, dùng PK `staffing_requirements(role_id, skill_id)` và `uq_employee_skill(employee_id, skill_id)` để tính điểm theo tập hợp. Phần ghép trạng thái phân công sau khi xếp hạng bắt đầu từ trang đã giới hạn. Truy vấn workload cũng được đo trên các khoảng giao nhau. Kế hoạch chi tiết tại `backups/staffing-qa/explain.txt`.

Đo 30 lần gọi tuần tự sau ba lượt làm nóng trên 1.000 ứng viên tổng hợp có 8.000 dòng kỹ năng chính thức. Trang 20 người với hai yêu cầu kỹ năng. Thấp nhất 26 ms, trung vị 29 ms, p95 39 ms, cao nhất 47 ms. Đây là phép đo API cục bộ trên cấu hình QA này. Kiểm thử SLA và tải đồng thời toàn hệ thống chưa thực hiện.

### Tệp thay đổi và bằng chứng

46 tệp gồm backend Staffing, truy vấn cấp chính thức dùng chung với Skill Matrix, tích hợp Employee Directory/People Search/Project History, Angular Staffing và điều hướng, migration, kiểm thử và tài liệu. Danh sách đường dẫn nằm tại `backups/staffing-qa/changed-files.txt`. Migration 01–23 giữ nguyên. Chi tiết API và route xem [Project Staffing](PROJECT_STAFFING.md) và [tài liệu API](API_DOCUMENTATION.md#project-staffing-v32).

48 ảnh Edge tại `backups/staffing-qa/screenshots/`. Các nhóm gồm dashboard ADMIN và HR, dự án/danh sách, vai trò và yêu cầu, form, ứng viên, phân công và lịch sử HR, ứng viên/phân công Manager, mức phù hợp, phân công và lịch sử Employee. Mỗi nhóm có hậu tố `-1440.png`, `-768.png`, `-360.png`. Ảnh và số liệu QA nằm ngoài phạm vi theo dõi của Git.


## SkillPath V3.2.1 — QA ngày 12/12/2026

Nhánh `feature/skillpath-v3-work-notifications`, baseline `067952d343d6c6cd88bcb3741a1145a4c48a8aa0`. Tổng cộng **86 tệp thay đổi** trong worktree. Database chính và localhost hiện hữu không nằm trong môi trường thử. Worktree chưa commit, push hay merge.

### Phạm vi triển khai

- Migration 25 lưu trạng thái, version và lịch sử đề xuất. Migration 26 giữ bảng outbox cũ và bổ sung trạng thái theo kênh. Migration 27 ghi đóng đề xuất cùng giao dịch nguồn khi mất phạm vi. Migration 01–24 giữ nguyên.
- RabbitMQ 4.3.6 native và Erlang 28.5.0.7. QA dùng node riêng trên loopback 5675. Docker CLI không hiện diện và WSL chưa cài. Dịch vụ RabbitMQ native hiện hữu vẫn chạy.
- Exchange `skillpath.events`, định tuyến bằng `inapp.<kind>` và `email.<kind>`. Hai queue quorum durable `skillpath.notification.inapp`, `skillpath.notification.email`. Exchange `skillpath.notification.dead` định tuyến về hai DLQ cùng tên hậu tố `.dlq`. Retry nghiệp vụ lưu trong MySQL theo từng kênh.
- Tính năng và endpoint mới ở [Work Center](WORK_CENTER.md), [Notification Center](NOTIFICATION_CENTER.md), [Staffing Proposals](STAFFING_PROPOSALS.md) và [tài liệu API](API_DOCUMENTATION.md). Routes gồm `/work-center`, `/notifications`, `/staffing/proposals`, `/staffing/my-proposals`, `/assessment-cycles/mine`, tìm kiếm/bộ lọc trên `/staffing/assignments` và danh mục lọc trên `/skill-matrix`.
- Đối chiếu SRS qua tài liệu truy vết trong worktree. Bản SRS đầy đủ dạng tệp riêng không có trong worktree này.

### Kết quả

| Kiểm tra | Trạng thái | Bằng chứng |
| --- | --- | --- |
| Maven verify | PASS | 55 bài kiểm thử thành công, 0 lỗi, 0 bỏ qua. Hồi quy OTP, kiểm thử MySQL QA, NACK, confirm timeout và AMQP live đều chạy. |
| Angular production build | PASS | Build production Angular 21. |
| MySQL fresh và nâng cấp | PASS | Fresh 01–27. Upgrade từ 24 có fixture kiểm tra trạng thái ASSIGNED, CLOSED và PENDING. Backfill tạo 0 quyết định giả. |
| Tìm kiếm và scope | PASS | MySQL 8.0.46 với Q, Quyên, quyen, QUYÊN, Nguyen, Đặng/dang, username, %, _, dấu nháy, trang sau và phối hợp bộ lọc. Manager ngoài scope nhận tập rỗng. |
| RabbitMQ thật | PASS | Giao thông báo in-app và email qua broker QA, khởi động lại app trên node QA và phục hồi lượt giao đã commit. Mandatory return và message lỗi vào DLQ đã được kiểm chứng trên RabbitMQ thật. NACK và confirm timeout được kiểm thử bằng mô phỏng ở mức publisher. |
| SMTP capture và HTML preview | PASS | Một MIME gửi cho một lần phân công, có HTML và plain text, dữ liệu tên được escape trong HTML. Thử QA qua localhost. |
| Notification Center, Work Center và RBAC | PASS | Đếm, đánh dấu một/tất cả, từ chối cập nhật mục của tài khoản khác, giữ task khi đã đọc, phản ánh phân công đã xử lý và thu hồi scope. |
| Đề xuất cạnh tranh | PASS | Hai HR phân công cùng version nhận 201 và 409. Kiểm tra hồi quy Staffing V3.2 về giữ suất, tải trùng, phạm vi và Project History đều qua. |
| Browser QA | PASS | Microsoft Edge 158. 72 ảnh ở 1440, 768 và 360 px cho bốn vai trò, có tìm kiếm, lọc, Escape/focus, deep link phân công, chu kỳ Employee và email preview. |
| Cưỡng bức kill tiến trình ngay giữa publish/ACK | NOT RUN | Kiểm thử MySQL đã xác minh fencing lease và idempotency. Chưa kill tiến trình thật đúng thời điểm. |
| Gmail nghiệp vụ thật | NOT RUN | Email nghiệp vụ mặc định tắt. Google Login và Gmail OTP PASS theo kiểm thử trước của chủ dự án. Hồi quy hợp đồng OTP tự động chạy trong Maven. |
| npm audit hiện hành | BLOCKED | Kiểm tra phê duyệt tự động từ chối gửi tên và phiên bản dependency đến npm Registry khi chưa có chấp thuận riêng. Frontend lockfile giữ theo baseline. |
| SLA và tải production | NOT RUN | Số đo dưới đây là mẫu QA cục bộ. |

### Mẫu thời gian QA

- Hai yêu cầu quyết định song song kết thúc trong **113 ms** ở lần chạy có SMTP capture.
- Từ lúc gửi yêu cầu phân công đến khi polling phát hiện in-app khoảng **1.803 ms**. Phát hiện email capture khoảng **2.062 ms**.
- Bài dừng broker QA quan sát lỗi kết nối sau **1.522 ms** và lượt giao hoàn thành sau **14.326 ms** kể từ lúc lệnh khởi động broker hoàn tất.
- Mẫu hồi quy Candidate API tuần tự 8 lần từ **18 ms** đến **43 ms**.
- Test trực tiếp xác minh tách người nhận thông báo, phạm vi Manager, quyền API ADMIN, xử lý ký tự tìm kiếm dạng literal và HTML escape. Chế độ mới không gửi business email mặc định.

Ảnh Edge và preview HTML nằm trong `backend/target/work-v321-evidence/`. Tệp capture QA ở `backend/target/work-qa-email.eml`. Thư mục build đã được Git bỏ qua.

### Tệp thay đổi

```text
.env.example
README.md
backend/pom.xml
backend/src/main/java/com/skilldevelopment/SkillDevelopmentApplication.java
backend/src/main/java/com/skilldevelopment/admin/AdminActivityRecorder.java
backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java
backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java
backend/src/main/java/com/skilldevelopment/assessment/AssessmentCycles.java
backend/src/main/java/com/skilldevelopment/assessment/AssessmentReminders.java
backend/src/main/java/com/skilldevelopment/department/DepartmentController.java
backend/src/main/java/com/skilldevelopment/matrix/MatrixController.java
backend/src/main/java/com/skilldevelopment/matrix/MatrixModels.java
backend/src/main/java/com/skilldevelopment/matrix/MatrixRepository.java
backend/src/main/java/com/skilldevelopment/matrix/MatrixService.java
backend/src/main/java/com/skilldevelopment/notification/ChannelDeliveries.java
backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java
backend/src/main/java/com/skilldevelopment/notification/NotificationConsumers.java
backend/src/main/java/com/skilldevelopment/notification/NotificationDelivery.java
backend/src/main/java/com/skilldevelopment/notification/NotificationOutbox.java
backend/src/main/java/com/skilldevelopment/notification/NotificationPublisher.java
backend/src/main/java/com/skilldevelopment/notification/NotificationRecipients.java
backend/src/main/java/com/skilldevelopment/notification/NotificationWorker.java
backend/src/main/java/com/skilldevelopment/notification/RabbitNotificationTopology.java
backend/src/main/java/com/skilldevelopment/notification/WorkCenterController.java
backend/src/main/java/com/skilldevelopment/notification/WorkflowEmail.java
backend/src/main/java/com/skilldevelopment/profile/SkillUpdateRequestRepository.java
backend/src/main/java/com/skilldevelopment/staffing/EmployeeSearch.java
backend/src/main/java/com/skilldevelopment/staffing/ProjectService.java
backend/src/main/java/com/skilldevelopment/staffing/ProposalRepository.java
backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java
backend/src/main/java/com/skilldevelopment/staffing/StaffingModels.java
backend/src/main/java/com/skilldevelopment/staffing/StaffingRepository.java
backend/src/main/java/com/skilldevelopment/staffing/StaffingService.java
backend/src/main/resources/application.properties
backend/src/test/java/com/skilldevelopment/notification/ChannelDeliveryMySqlTest.java
backend/src/test/java/com/skilldevelopment/notification/CycleReminderDeliveryTest.java
backend/src/test/java/com/skilldevelopment/notification/NotificationPublisherTest.java
backend/src/test/java/com/skilldevelopment/notification/RabbitTransportQaTest.java
backend/src/test/java/com/skilldevelopment/staffing/AssignmentSearchMySqlTest.java
db/25_staffing_proposal_workflow.sql
db/26_notification_channels.sql
db/27_staffing_proposal_scope.sql
docs/API_DOCUMENTATION.md
docs/DESIGN_SYSTEM.md
docs/EMAIL_TEMPLATES.md
docs/NOTIFICATION_CENTER.md
docs/PROJECT_STAFFING.md
docs/RABBITMQ_MESSAGING.md
docs/SKILL_MATRIX.md
docs/SRS_TRACEABILITY.md
docs/STAFFING_PROPOSALS.md
docs/TEST_REPORT.md
docs/V3_FOUNDATION.md
docs/WORK_CENTER.md
frontend/public/icons/outline.svg
frontend/src/app/app.routes.ts
frontend/src/app/features/approvals/approvals.component.html
frontend/src/app/features/approvals/approvals.component.ts
frontend/src/app/features/assessment/assessment-cycles.component.ts
frontend/src/app/features/assessment/my-assessment-cycles.component.ts
frontend/src/app/features/my-skills/my-skills.component.html
frontend/src/app/features/my-skills/my-skills.component.ts
frontend/src/app/features/skill-matrix/matrix-api.service.ts
frontend/src/app/features/skill-matrix/matrix-page.component.html
frontend/src/app/features/skill-matrix/matrix-page.component.ts
frontend/src/app/features/staffing/staffing-api.service.ts
frontend/src/app/features/staffing/staffing-assignments.component.ts
frontend/src/app/features/staffing/staffing-candidates.component.html
frontend/src/app/features/staffing/staffing-dashboard.component.ts
frontend/src/app/features/staffing/staffing-proposals.component.html
frontend/src/app/features/staffing/staffing-proposals.component.ts
frontend/src/app/features/staffing/staffing.css
frontend/src/app/features/staffing/staffing.models.ts
frontend/src/app/layout/app-shell.component.css
frontend/src/app/layout/app-shell.component.html
frontend/src/app/layout/app-shell.component.ts
frontend/src/app/layout/navigation-groups.ts
frontend/src/app/shared/metric.component.ts
frontend/src/app/shared/notification-bell.component.css
frontend/src/app/shared/notification-bell.component.ts
frontend/src/app/shared/notification-center.component.ts
frontend/src/app/shared/notifications.service.ts
frontend/src/app/shared/work-center.component.ts
scripts/test-rabbit-recovery-qa.ps1
scripts/test-work-notification-browser-qa.mjs
scripts/test-work-notification-qa.mjs
```


## ADMIN Onboarding và Search UX — 13/12/2026

Worktree `F:/SkillPath_V3_WORK_NOTIFICATIONS`, nhánh `feature/skillpath-v3-work-notifications`, baseline `067952d`. Đợt bổ sung thay đổi 32 tệp trên implementation V3.2.1 hiện tại. Không thêm migration.

| Kiểm tra | Trạng thái | Kết quả |
| --- | --- | --- |
| Maven verify | PASS | 55 test, 0 lỗi, 0 bỏ qua. Có MySQL và RabbitMQ QA. |
| Angular production build | PASS | Build thành công. |
| Combobox và phân trang MySQL | PASS | Q, Tân/Tan/TÂN, username chứa tanvlog, Quyên/quyen, hai Employee trùng tên, ký tự wildcard được xem là literal. Fixture 21 dòng có 20 mục trang đầu và 1 mục riêng ở trang hai. |
| Phân công Manager và Work Center | PASS | Hàng đợi chỉ đếm một lần khi Employee thiếu cả phòng và Manager. Hồ sơ mới nằm trong hàng đợi. Phân công hợp lệ đưa mục ra khỏi hàng đợi. Khóa Manager làm mục xuất hiện và mở khóa khôi phục hiệu lực khi còn cùng phòng. |
| Quyền, snapshot, scope và migration 27 | PASS | Manager nhận 403 khi gọi picker ADMIN. Snapshot cũ trả 409. Đổi Manager và chuyển Employee sang phòng khác đóng các đề xuất PENDING tương ứng. Chuyển về phòng cũ giữ lịch sử CLOSED. |
| Thông báo | PASS | Employee, Manager cũ và Manager mới nhận thông báo in-app qua RabbitMQ QA. Gửi lại cùng Manager không sinh thêm thông báo. |
| Edge 1440, 768 và 360 px | PASS | Kiểm tra kết quả trùng tên và hành vi không tự chọn, mũi tên, Enter, Escape và focus, click ngoài, xóa lựa chọn, tìm trên Work Center, deep link sau tạo, xác nhận xếp phòng, trạng thái thiếu Manager và picker trong Quản lý phòng ban. |
| Email thật | NOT RUN | Cờ email nghiệp vụ tắt trên backend QA. |

MySQL dùng schema QA `skillpath_v321_search_qa_20261212`. Angular QA chạy trên `127.0.0.1:14211`, backend trên `127.0.0.1:18091`, broker riêng trên 5675. Tài khoản kiểm thử có username gắn mã fixture. Hồ sơ Nguyễn Duy Tân và cơ sở dữ liệu chính không tham gia kiểm thử. 15 ảnh lưu trong `backend/target/admin-onboarding-evidence/`. Chưa commit, push hoặc merge.

### Tệp thay đổi trong đợt này

```text
README.md
docs/ADMIN_ONBOARDING.md
docs/API_DOCUMENTATION.md
docs/DESIGN_SYSTEM.md
docs/NOTIFICATION_CENTER.md
docs/SRS_TRACEABILITY.md
docs/TEST_REPORT.md
docs/WORK_CENTER.md
backend/src/main/java/com/skilldevelopment/admin/AdminActivityRecorder.java
backend/src/main/java/com/skilldevelopment/admin/AdminDirectory.java
backend/src/main/java/com/skilldevelopment/approval/ApprovalModels.java
backend/src/main/java/com/skilldevelopment/approval/ManagerAssignmentController.java
backend/src/main/java/com/skilldevelopment/notification/ChannelDeliveries.java
backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java
backend/src/main/java/com/skilldevelopment/notification/NotificationOutbox.java
backend/src/main/java/com/skilldevelopment/notification/NotificationRecipients.java
backend/src/main/java/com/skilldevelopment/notification/WorkCenterController.java
frontend/src/app/core/services/approval.service.ts
frontend/src/app/features/users/admin-api.service.ts
frontend/src/app/features/users/department-management.component.html
frontend/src/app/features/users/department-management.component.ts
frontend/src/app/features/users/manager-assignment.component.html
frontend/src/app/features/users/manager-assignment.component.ts
frontend/src/app/features/users/user-management.component.html
frontend/src/app/features/users/user-management.component.ts
frontend/src/app/shared/notifications.service.ts
frontend/src/app/shared/searchable-combobox.component.css
frontend/src/app/shared/searchable-combobox.component.html
frontend/src/app/shared/searchable-combobox.component.ts
frontend/src/app/shared/work-center.component.ts
scripts/test-admin-onboarding-browser-qa.mjs
scripts/test-admin-onboarding-qa.mjs
```

## Audit toàn hệ thống — 13/12/2026

Maven verify 55/55. Angular production build thành công. API E2E 10/10 suite sau khi tách fixture cần schema sạch. Business lifecycle, SMTP capture và RabbitMQ live đều qua. RabbitMQ QA phục hồi delivery sau 13.002 ms kể từ khi bật lại. Edge có 204/204 lượt kiểm tra ở 1440/768/360, kèm 192 ảnh. ADMIN Onboarding API và Edge tương tác qua ở ba viewport, thêm 15 ảnh. Đọc [báo cáo audit](FULL_SYSTEM_AUDIT.md) để xem khoảng trống coverage và tiêu chí release.

### Chạy lại trên QA cô lập

Đặt `SKILLPATH_QA_ADMIN_PASSWORD` qua biến môi trường và tạo `qa_admin` QA. Dùng API loopback 18092 với schema riêng có 01–28, RabbitMQ QA 5675 với vhost riêng, SMTP capture loopback 11025. Tạo API QA 18093 và 18094 trên hai schema sạch cùng migration và không có dữ liệu người dùng ngoài admin QA cho hai suite phụ thuộc catalogue mặc định.

```powershell
mvn.cmd -f backend/pom.xml verify
npm.cmd --prefix frontend run build -- --configuration production
node.exe scripts/run-system-api-regression-qa.mjs test-roadmap-qa.mjs test-competency-mvp-qa.mjs test-evidence-qa.mjs test-hr-v2-qa.mjs test-manager-v2-qa.mjs test-project-staffing-qa.mjs test-skill-matrix-qa.mjs test-srs-completion-qa.mjs
$env:SKILLPATH_FULL_AUDIT_QA_PORT = '18093'
node.exe scripts/run-system-api-regression-qa.mjs test-employee-v2-qa.mjs
$env:SKILLPATH_FULL_AUDIT_QA_PORT = '18094'
node.exe scripts/run-system-api-regression-qa.mjs test-position-framework-qa.mjs
node.exe scripts/test-full-system-lifecycle-qa.mjs
node.exe scripts/test-full-system-browser-qa.mjs
node.exe scripts/benchmark-full-system-qa.mjs
node.exe scripts/generate-system-inventory.mjs --write
```

Maven bật phần tích hợp bằng `SKILLPATH_SEARCH_QA_SCHEMA`, `SKILLPATH_MESSAGING_QA_SCHEMA` và `SKILLPATH_RABBIT_LOOPBACK_QA=true`. Edge dùng Playwright Core từ `SKILLPATH_QA_PLAYWRIGHT` hoặc `backend/target/browser-tools/node_modules/playwright-core`. Benchmark đọc fixture từ lifecycle. Để tái tạo số đo cùng quy mô, seed 1.000 account tổng hợp QA có ít nhất một kỹ năng đã xác nhận trước benchmark.

Dùng `scripts/test-work-notification-qa.mjs` với `SKILLPATH_WORK_QA_ORIGIN=http://127.0.0.1:18092`, `SKILLPATH_QA_ADMIN_USERNAME=qa_admin` và đường dẫn kết quả `SKILLPATH_WORK_QA_FIXTURE` / `SKILLPATH_WORK_QA_EMAIL` nằm trong `backend/target/full-system-audit`. Dùng fixture đầu ra đó với `scripts/test-rabbit-recovery-qa.ps1` và các tham số `-QaSchema skillpath_full_audit_qa_20261213 -QaPort 18092`, cùng đường dẫn `-RabbitCtl` và `-Mysql`. Script restart node QA đã được giới hạn tên. Chạy recovery riêng với các suite khác sử dụng broker này.

Để chạy onboarding trên cùng schema, đặt `SKILLPATH_ONBOARDING_QA_API=http://127.0.0.1:18092/api` và chạy `node.exe scripts/test-admin-onboarding-qa.mjs`. Sau đó phục vụ Angular ở cổng `14213` với proxy API 18092, đặt `SKILLPATH_ONBOARDING_QA_WEB=http://127.0.0.1:14213` và chạy `node.exe scripts/test-admin-onboarding-browser-qa.mjs`.

Evidence được Git ignore trong `backend/target/full-system-audit`. Ảnh Edge ở thư mục con `edge` và `admin-onboarding-evidence`. Kết quả SQL đối chiếu Dashboard và Work Center ở `data-reconciliation.json`. Xem [danh sách tệp thực tế](FULL_SYSTEM_AUDIT_FILES.md).

## Release stabilization V3.2.1 — 13/12/2026

Xem [checkpoint release](V3_2_1_RELEASE_REVIEW.md) để đối chiếu số test, backlog, migration 28 nguyên văn và UAT rút gọn. Dùng API QA 18095, schema `skillpath_release_qa_20261213`, vhost `skillpath_release_qa`, SMTP capture 11026 và Angular production browser harness 14215. Cấu hình `SKILLPATH_QA_ADMIN_PASSWORD` từ biến môi trường trước khi chạy.

```powershell
$env:SKILLPATH_FULL_AUDIT_QA_API = 'http://127.0.0.1:18095/api'
node.exe scripts/test-release-stabilization-qa.mjs
$env:SKILLPATH_FULL_AUDIT_QA_PORT = '18095'
node.exe scripts/run-system-api-regression-qa.mjs test-srs-completion-qa.mjs test-project-staffing-qa.mjs
node.exe scripts/test-full-system-browser-qa.mjs --release
& scripts/test-migration-28-release-qa.ps1 -Mysql 'C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe'
```

Kết quả cuối gồm **57/57 Maven**, Angular production, API release và hai suite replay, 8 ca MySQL trigger và rollback, 15/15 Edge, RabbitMQ live và SMTP capture. Luồng Gmail thật và process-kill đúng ranh giới publish/ACK chưa chạy. Npm Registry audit bị chặn.

SMTP capture chạy cùng `scripts/test-work-notification-qa.mjs`, `SKILLPATH_WORK_QA_ORIGIN=http://127.0.0.1:18095`, `SKILLPATH_QA_SMTP_PORT=11026` và địa chỉ synthetic khớp allowlist của app. Fixture dùng email có unique trong schema. Khi chạy lại trên cùng schema, dùng địa chỉ synthetic mới đã cấu hình tương ứng hoặc schema QA mới. Evidence ở `backend/target/release-qa`.

## PR #17 — targeted source review

Checkpoint `6ed5ad592b7aff0b38b5a0c865f906e7318125d9`. Schema MySQL `skillpath_pr17_qa_20261213`, broker QA loopback 5675 và vhost `skillpath_pr17_qa`. Chỉ dùng tài khoản tổng hợp. [Findings và thay đổi nguồn](V3_2_1_RELEASE_REVIEW.md#pr-17--targeted-source-review).

| Kiểm tra | Kết quả | Bằng chứng |
| --- | --- | --- |
| REV-01 trước sửa | PASS tái hiện | API trả 409 khi HR giảm allocation của assignment ACTIVE. Edge 1440 vẫn hiển thị “Sửa phân bổ” với max 100%. |
| REV-01 API/MySQL | PASS | Cho giảm tỷ lệ và thu hẹp ngày, trả 409 cho tăng tỷ lệ, mở rộng một đầu ngày, tạo mới khi khóa và version cũ. Hoàn thành và hủy chạy khi khóa. Sửa mở rộng hợp lệ sau mở khóa. Race gồm khóa tài khoản và hai sửa cùng version chỉ có một sửa thành công. MySQL đối chiếu số dòng UPDATED và version. |
| REV-01 Edge production | PASS 3/3 | 1440, 768, 360 px. Nút HR, mô tả gắn với input, giới hạn ngày và tỷ lệ, mở dialog bằng Enter, submit bị khóa ở giá trị vượt giới hạn. Lưu giảm tỷ lệ thành công ở 1440. |
| REV-02 RabbitMQ/MySQL | PASS | Đề xuất đã NOT_SELECTED trước lúc giao bị SKIPPED / INELIGIBLE_RECIPIENT ở INAPP và EMAIL. Đề xuất UNDER_REVIEW nhận INAPP và vẫn xuất hiện trong lịch sử sau khi HR xử lý. Thông báo kết quả Staffing, tạo assignment và xác nhận kỹ năng đều đến đúng người nhận QA. |
| Legacy email | PASS | Ca JUnit giữ MANAGER_APPROVED đến sau khi HR xác nhận. Worker chuyển SKIPPED và SMTP mock không nhận lời gọi. |
| Maven verify | PASS 58/58 | 0 fail, 0 error, 0 skip, có test tích hợp MySQL và RabbitMQ loopback. |
| Angular production build | PASS | Initial bundle 378,74 kB. |
| Gmail thật | NOT RUN | Hai kênh chạy trong QA. Fixture email không có người nhận SMTP đủ điều kiện. |

Chạy API QA tại 18097 với messaging bật và tạm tắt hai kênh in-app/email. Đặt `SKILLPATH_FULL_AUDIT_QA_API=http://127.0.0.1:18097/api`, `SKILLPATH_PR17_MYSQL` trỏ đến MySQL client, cùng thông tin đăng nhập QA qua biến môi trường. Chạy pha chuẩn bị trước, rồi mở instance dùng cùng schema/vhost và bật hai kênh để consumer nhận message đã giữ. Pha giao hoàn tất proposal đối chứng sau khi kiểm tra notification.

```text
node scripts/test-pr17-targeted-qa.mjs
node scripts/test-pr17-targeted-qa.mjs --delivery
node scripts/test-full-system-browser-qa.mjs --pr17
```

Evidence lưu ở `backend/target/pr17-qa`, gồm JSON browser trước/sau, ảnh và trạng thái delivery ngoài Git. Migration 01–28 giữ nguyên.

## SkillPath V3.3 — Advanced Matching — 13/12/2026

Worktree `F:\SkillPath_V3_ADVANCED_MATCHING`, nhánh `feature/skillpath-v3-advanced-matching`, baseline `4adab41`. QA dùng schema `skillpath_v33_matching_qa_20261213` và `skillpath_v33_fresh_qa_20261213`, API 18099/18100, Edge 14219 và vhost RabbitMQ `skillpath_v33_matching` trên broker QA 5675. Fixture dùng tài khoản tổng hợp. [Phạm vi và hướng dẫn](ADVANCED_MATCHING.md).

| Kiểm tra | Trạng thái | Evidence |
| --- | --- | --- |
| Maven verify | PASS 61/61 | 0 fail, 0 error, 0 skip. Có công thức weighted-v1, scope, auth, MySQL và RabbitMQ QA. |
| Angular production build | PASS | Initial bundle 378,74 kB. Lazy chunk Staffing project detail 75,91 kB. |
| MySQL migration | PASS | Fresh 01–29 và upgrade từ 28. Fixture trước nâng cấp giữ cấp tối thiểu 3, nhận weight 1 và PREFERRED. |
| Business E2E | PASS | HR đặt trọng số, Manager xem ứng viên và gửi đề xuất, HR đối chiếu, ghi lý do ngoại lệ và phân công, Employee nhận in-app và xem cơ hội. So sánh chặn ID ngoài scope. Pending skill không đổi điểm chính thức. |
| Kinh nghiệm và phát triển | PASS | Assignment hoàn thành từ cùng template được tính là kinh nghiệm có nguồn. Employee thấy khóa đúng cấp, khóa ngừng hoạt động bị loại và hiển thị bước Roadmap liên quan. |
| Concurrency, snapshot, và version | PASS | Hai HR tranh suất cuối và workload xuyên dự án trong suite Staffing. E2E từ chối version cũ và tài khoản bị khóa, cho giảm phân bổ theo REV-01. Ca song song xác nhận kỹ năng và phân công cho snapshot cấp null và điểm 0%, điểm hiện hành 100% sau commit. Snapshot giữ nguyên sau chỉnh policy/kỹ năng. |
| Hồi quy API | PASS 8/8 | Roadmap, Competency, Evidence, HR V2, Manager V2, SRS Completion, Project Staffing và Skill Matrix. ADMIN Onboarding và Work Center PASS thêm trên QA riêng. |
| Edge production | PASS 12/12 | ADMIN, HR, Manager, Employee ở 1440/768/360. Kiểm tra quyền trang, nhập trọng số không hợp lệ, bộ lọc availability, combobox, modal Escape, mở hộp phân công, breakdown và link phát triển. 24 ảnh trong `edge`. |
| Gmail thật và tải production | NOT RUN | QA dùng in-app. Benchmark giới hạn trong localhost. |

Lượt hồi quy đầu trên schema đã có fixture phát hiện các suite đếm tuyệt đối dùng giả định schema sạch. Đã chạy lại trên schema riêng theo đúng thứ tự và giữ assertion. Lượt E2E về Roadmap đã sửa fixture đọc ID tại `target.id`. Lượt E2E về khóa học đã tách fixture khỏi khóa học cũ bị giới hạn top 3. Sau đợt chạy gộp, MySQL xác nhận notification đến sau thời gian chờ cũ. Kiểm thử QA chờ có giới hạn cho lần replay và vẫn yêu cầu notification đúng ID.

### Benchmark localhost

1.000 Employee tổng hợp có cấp Java và Spring, 250 assignment ACTIVE do fixture tạo. Mỗi request đọc và parse JSON. 60 mẫu mỗi nhóm đo, tối đa 8 request song song.

| Truy vấn | Median | P95 | Lỗi |
| --- | ---: | ---: | ---: |
| Xếp hạng | 336 ms | 401 ms | 0/60 |
| Lọc availability | 337 ms | 470 ms | 0/60 |
| So sánh | 129 ms | 170 ms | 0/60 |

### Chạy lại và evidence

Cấu hình QA bằng biến môi trường, Apply migration 29 vào schema QA sau 28. Dùng loopback và tắt email. Đặt `SKILLPATH_QA_ADMIN_PASSWORD` trong tiến trình test.

```powershell
mvn.cmd -o -f backend/pom.xml verify
npm.cmd --prefix frontend run build -- --configuration production
node.exe scripts/test-advanced-matching-qa.mjs
node.exe scripts/test-full-system-browser-qa.mjs --v33
node.exe scripts/benchmark-advanced-matching-qa.mjs
```

Benchmark đọc fixture từ E2E và yêu cầu 1.000 hồ sơ QA. `backend/target/v33-qa` lưu dữ liệu đo, log, ảnh, status Git, diff stat và kiểm tra concurrency ngoài Git. Trigger dữ liệu chính, migration 01–28 và HEAD của worktree V3.3 giữ nguyên.

## SkillPath V3.3.1 — Enterprise UI và Avatar — 13/12/2026

Baseline `0a0917f` chứa `1c76da0` của PR #18. QA dùng MySQL loopback 33408, schema `skillpath_v331_qa` và `skillpath_v33_fresh_qa_20261213`. API baseline 18115, candidate 18116 và regression 18117. RabbitMQ QA port 5681 dùng vhost tách giữa hai schema. Frontend QA dùng 14225/14226. Fixture tổng hợp, email workflow tắt.

| Hạng mục | Trạng thái | Kết quả |
| --- | --- | --- |
| Baseline route, API và binding | PASS | 38 route màn hình và 3 mục router hạ tầng. Đối chiếu đủ 138 mapping REST và 281 binding cũ, thêm 4 mapping Avatar và 7 binding mới. Backend Staffing và Notification giữ cùng source với baseline. |
| Angular production | PASS | Initial bundle khoảng 377,72 kB, 102,86 kB ước tính truyền tải. Baseline QA dựng production với tối ưu font bên ngoài tắt do DNS. |
| Maven aggregate | PASS | 65/65, 0 fail, 0 error, 0 skip. JUnit MySQL cho scope/search, delivery và RabbitMQ chạy trên cổng QA. |
| MySQL migration | PASS | Schema chính của lượt QA chạy 01–29, sau đó nâng từ 29 lên 30. Schema hồi quy áp dụng mới 01–30. Hash nội dung migration 01–29 khớp baseline. |
| Avatar API | PASS | Bốn role tự upload/đọc, format thực, dữ liệu giả/hỏng, pixel và giới hạn byte, batch tối đa 24, ownership, scope, mất scope, cập nhật đồng thời, xóa lặp và persistence sau restart. |
| Advanced Matching | PASS | Score cũ, weighted-v1, thiếu bắt buộc, availability, đối chiếu, scope, phát triển, đề xuất, `policyVersion`, ngoại lệ, snapshot, sửa workload và in-app từ RabbitMQ. |
| Hồi quy nghiệp vụ | PASS | 8 suite trong lượt gộp: Roadmap, Competency, Evidence, HR, Manager, SRS Completion, Project Staffing, Skill Matrix. ADMIN Onboarding PASS khi rerun với vhost riêng. |
| Edge trên bản V3.3.1 | PASS | 127/127 ca gồm ảnh năm viewport, route theo role ở 1440 px, thao tác Avatar, bàn phím drawer/account menu, Directory, đọc từng thông báo và đọc tất cả, kiểm tra trạng thái Work Center, Matching và Comparison. |
| Baseline Edge | FAIL 1 ca trước thay đổi | Admin Dashboard baseline ở 360 px tràn ngang 24 px với fixture cuối. Ca tương ứng trên V3.3.1 PASS. Tổng hợp trước/sau 158/159. |
| Contrast mẫu | PASS | Banner trắng/nền tím 6,20:1, mục sidebar active 9,37:1, đầu bảng Directory 8,43:1, initials avatar 8,44:1. |
| Browser đầy đủ từng thao tác, WCAG chuyên sâu, Google/Gmail thật và tải production | NOT RUN | Lượt Edge kết hợp smoke route với các thao tác có assertion đã liệt kê. QA dùng SMTP loopback không hoạt động và broker riêng. |

Lượt QA đầu phát hiện avatar header ngừng tải khi cuộn khỏi viewport và ca focus drawer cần đồng bộ sau render. V3.3.1 giữ avatar đã vào viewport cho đến khi component bị hủy và mở drawer với visibility có hiệu lực ngay. Lượt kế tiếp phát hiện Account Settings tràn 5 px ở 1024 px, đã sửa grid và độ rộng control. Lượt Edge cuối đã qua cả ba ca trên. Ca Avatar và bàn phím mobile qua thêm 3/3 lượt lặp sau khi runner chờ focus trở lại nút mở điều hướng trước thao tác sang menu tài khoản. Suite Onboarding chạy lại sau khi tách broker vhost theo schema để các consumer QA xử lý đúng outbox.

Build và QA có thể chạy lại bằng `npm --prefix frontend run build -- --configuration production`, `mvn -f backend/pom.xml verify`, `node scripts/test-avatar-qa.mjs`, `node scripts/test-enterprise-browser-qa.mjs` và các suite nghiệp vụ đã có. Browser runner cần build baseline, fixture V3.3, Playwright Core và các biến QA riêng. Bộ ảnh, JSON kiểm kê, báo cáo thao tác và danh sách tệp được bàn giao ngoài Git.

[Checklist](UI_PRESERVATION_CHECKLIST.md) · [Avatar](AVATAR_MANAGEMENT.md).

## SkillPath V3.3.1 — Final Enterprise UI và Motion — 13/12/2026

Before dùng source worktree V3.3.1 tại đầu lượt polish, HEAD `0a0917f`. After dùng bản build production cuối. Edge chạy trên frontend loopback 14225/14226 và cùng API QA 18116. Hai bộ ảnh dùng dữ liệu tổng hợp trong schema QA, với cùng viewport 1440 và 360 px để đối chiếu. Các màn hình After còn được kiểm tra ở 1920, 1024 và 768 px.

| Kiểm tra | Trạng thái | Kết quả |
| --- | --- | --- |
| Angular production | PASS | Cả hai bản dựng thành công. Initial bundle từ khoảng 377,72 kB lên 382,90 kB. Chênh lệch 0,97 kB truyền tải ước tính. |
| Kiểm kê nguồn | PASS | 38 màn hình, 41 mục router gồm shell/redirect, 142 API mappings và 288 binding. So khớp từng mục, bỏ qua số dòng trong nguồn. |
| Hồi quy Edge gộp | PASS | 165/165, gồm 32 Before và 133 After. Có smoke route theo role, Dashboard, Avatar, drawer và menu tài khoản, Directory, thông báo/deep link, Advanced Matching, đối chiếu và combobox. |
| Edge trọng tâm | PASS | 7/7. Tooltip bàn phím, toggle và lưu preference của bốn role, transition 240 ms, reduced motion, KPI trước shortcut, tiến độ khớp API, Dashboard có việc/rỗng, upload/thay/xóa ảnh, bấm ngoài drawer để đóng và đổi tài khoản. |
| Phạm vi kỹ thuật | PASS | Thay đổi giới hạn ở frontend, test trình duyệt và tài liệu. Migration 01–30 và nguồn backend dùng đúng bản V3.3.1 trước polish. |
| Kiểm thử màn hình đọc, GPU thiết bị thật, trình duyệt ngoài Edge | NOT RUN | Focus và reduced motion được kiểm tra bằng Edge với bàn phím và các viewport đã nêu. |

Các lượt trọng tâm ban đầu đã phát hiện hai điều kiện chạy test. Ca tài khoản rỗng cần browser context riêng để tránh guard phiên cũ. Ca tooltip cần chờ rail hoàn tất 240 ms trước khi đo. Lượt cuối dùng các điều kiện này. Toàn bộ ảnh và JSON bằng chứng nằm ngoài Git.

Lệnh browser dùng `node scripts/test-enterprise-browser-qa.mjs --polish`. Dùng `--polish-focused` để chạy phần trọng tâm. Cả hai cần build production, Playwright Core, tài khoản tổng hợp và fixture QA V3.3.
