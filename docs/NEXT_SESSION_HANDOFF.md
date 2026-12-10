# SkillPath — bàn giao 10/12/2026

## Git và cách khôi phục

- Checkout: F:/6DeTai/SkillPath, branch fix/manager-assignment-scope, HEAD aa95b09 (Manager Scope). Các commit local phía trên origin/feat/account-locking là 4bf60f6 (UI) và aa95b09 (Manager Scope). Checkpoint này không tạo commit và index trống.
- Giữ nguyên thay đổi nguồn. Hai tệp app-shell.component.ts và app-shell.component.html cùng chứa vá menu tài khoản và navigation tính năng mới. Roadmap và Position cũng chia sẻ UI với Course Catalog. Manifest lưu chính xác bản đã kiểm thử trước khi tách commit.
- Bản sao local của các tệp trong manifest: C:\Users\FPTSHOP\AppData\Local\SkillPath\checkpoints\aa95b09-20261210-141139. Không upload bản sao. Dùng checksum để so sánh, phục hồi từng tệp bị thiếu sau khi kiểm tra diff; không chép đè working tree có sửa đổi mới. Bản sao dựa trên checkout aa95b09 và không chứa kho Git, cấu hình bí mật hay dữ liệu MySQL.
- Trước khi thao tác Git, đối chiếu branch, HEAD, index, git status --short --untracked-files=all. Tách UI và nghiệp vụ ở mức hunk khi có thể kiểm thử chính xác nội dung đã stage. Stage bằng đường dẫn tường minh và rà lại git diff --cached. Không reset, clean, stash hoặc force checkout.

## PR và thứ tự tích hợp

| PR | Base hiện tại | Head | Trạng thái |
|---|---|---|---|
| #2 | main | fix/prevent-duplicate-skill-requests (93762b0) | Open |
| #3 | main | fix/patch-frontend-build-dependencies (8f669cd) | Open |
| #4 | fix/prevent-duplicate-skill-requests | feat/account-locking (2006450) | Open |

Đã đối chiếu GitHub bằng tài khoản HuuThien-it, chỉ đọc. Xử lý #2 trước #4. Khi #2 được tích hợp, xác minh lại base và diff #4 theo hình thức tích hợp thực tế, đặc biệt nếu dùng squash. #3 độc lập về base, chưa là tổ tiên HEAD và cần chạy lại CI/build sau khi kết hợp thay đổi dependency. MVP hiện đứng trên #4.

## Migration

- 07 thuộc PR #4, bắt đầu ở 4ca5a12. Thêm user_accounts.session_version và account_status_audit. JWT và JPA của checkout hiện tại dùng session_version. 08–11 không tham chiếu trực tiếp cột này, nhưng backend tích hợp cần schema đã có 07.
- 08 thêm job_positions và position_skill_requirements, dùng danh mục skills từ 01.
- 09 thêm career_roadmaps, career_roadmap_steps và career_roadmap_history, cần job_positions từ 08 cùng users và skills.
- 10 thêm skill_evidence, dùng users, skills và skill_update_requests từ 05. Manager scope dùng bảng phân công từ 06.
- 11 thêm employee_current_positions và skill_courses, cần users, skills và job_positions từ 08. Endpoint gợi ý đọc các bước từ 09.
- Không trùng số migration. 01–11 đã PASS trên MySQL 8.0 QA riêng ở checkpoint MVP. 08–11 chưa áp dụng vào database đang dùng; lượt handoff không chạy migration.

## Phạm vi đã triển khai

| Module | API | Angular |
|---|---|---|
| Manager Scope | /api/manager-assignments, /api/approvals | /approvals |
| Position Framework và Skill Gap | /api/positions, /api/positions/{id}/gap | /positions |
| Roadmap | /api/roadmaps và các endpoint theo lộ trình | /roadmap |
| Minh chứng | /api/evidence, /api/evidence/{id}/file | /my-skills, /approvals |
| Dashboard | /api/dashboard/competencies | /dashboard |
| Khóa học và vị trí hiện tại | /api/courses, /api/employee-positions, /api/roadmaps/{id}/courses | /positions, /roadmap |

## Bằng chứng và việc còn thiếu

- PASS chạy lại Maven verify 15/15 trên bản sao nguồn tạm; Angular production build; git diff --check. Cảnh báo runtime Mockito/Java agent vẫn xuất hiện, không làm thất bại test.
- PASS trước đó trên MySQL QA: phân công đồng thời, Employee → Manager → HR, Skill Gap chỉ lấy cấp HR xác nhận, Roadmap đồng thời/snapshot, upload/tải và quyền, Dashboard scope, gợi ý và vị trí hiện tại. PASS Edge/Playwright: HR desktop và Employee/Manager 360 px. Xem TEST_REPORT.md.
- Danh sách 46 tệp ban đầu được kiểm tra theo mẫu phát hiện token/khóa/mật khẩu, không có kết quả khớp hoặc đường dẫn tệp tạm/dump. Script QA chỉ chứa fixture tổng hợp và đọc credential từ môi trường. Quét này không xác nhận toàn bộ lịch sử Git.
- NOT RUN: thử nâng cấp 07 → 08–11 trên bản sao dữ liệu QA đại diện, mô phỏng lỗi MySQL giữa upload, tải tệp từ màn hình xét duyệt, kiểm thử focus/screen reader và các kích thước khác. CI trên tổ hợp PR/MVP chưa chạy. Không có FAIL/BLOCKED mới trong các lệnh đã hoàn thành ở lượt handoff.
- FR-15 còn mô hình phòng ban; FR-01 còn sửa thông tin tài khoản. Các FR khác ngoài phạm vi MVP tra SRS_TRACEABILITY.md. Trước khi đưa lên main, chạy lại migration theo thứ tự trên bản sao QA, xác minh bảo toàn dữ liệu, chạy regression quyền và UI, tích hợp dependency #3 trên nhánh review và yêu cầu Thiện phê duyệt merge.

## Manifest

M là tệp tracked đã sửa. ?? là tệp untracked. SHA-256 tính trên nội dung tại checkpoint. Tệp handoff tự liệt kê bên dưới và được kiểm tra bằng bản sao độc lập.

```
M  ec99aa7bbf741b2cc79329f60e6c10aa47aaaba674910060ca7050b1784c9cd1  backend/pom.xml
M  c9b0f9778476fb9e7dbf3884560626d712d5c69e6d21ef7b85d2e863a003fdae  backend/src/main/resources/application.properties
M  de4f126c3cd31a3721200612a35cc35154249cb567a9c577e2bdfe7b4d2c9afa  docs/DATABASE_DESIGN_PLAN.md
M  65e9459f4165dd84dc8039e62d043efd287e3f008751a383a13a5e69f423975d  docs/IMPLEMENTATION_PROGRESS.md
M  7e385d8910bb235714f20b717ae808437de7035a824ca91f0d7a181b5085bedb  docs/SRS_TRACEABILITY.md
M  918a1cbd8904aee9ddf4e7469186722f7eb2cb2d6ca9d7b507c9f47de2daa438  docs/TEST_REPORT.md
M  f5d0f977bfb33bb403d5bef34e234f771e5fd9e9f3b15aca59b898b372f5497f  frontend/src/app/app.routes.ts
M  b31e718d001e5707dc1c07f5b66bf4fde02601e60f6c675b7f7be5d8749072bb  frontend/src/app/features/approvals/approvals.component.html
M  19747bffb90d5963c06320c9f2c0967bee8b7014d0fdcc98b0ecff05b8034c7c  frontend/src/app/features/approvals/approvals.component.ts
M  fe182782d25e45bbd53a0a12ade02d1c2cc83bde8b6ad36331e3f6be46cfd83a  frontend/src/app/features/dashboard/dashboard.component.html
M  cdd6d0165f69ee058f0f38625f3e3c9b0a8794479850050b007b172fd76be6b3  frontend/src/app/features/dashboard/dashboard.component.ts
M  6a64cf066dc4022b8c2885680addcca3cb3cc5e1ddc16f0c261fb22cc4d62569  frontend/src/app/features/my-skills/my-skills.component.html
M  eca698c57e39ecc530ae4eba076c876a915ca7dcd3b9a9ec5682d2b078a15c05  frontend/src/app/features/my-skills/my-skills.component.ts
M  3d3f86d81d7359149fd26883b8cd06aae1c818eae6131c09d61a409215b7eb03  frontend/src/app/layout/app-shell.component.css
M  389196676356c3d14648d52a09ad7009f1b5259cada21bb96acf9cfbe82a983a  frontend/src/app/layout/app-shell.component.html
M  4d1a02223e31edd04156ce8f0b8dd2b98aebb15fa75f5f365825911204eab715  frontend/src/app/layout/app-shell.component.ts
M  87b4fd573536fd03504c84c95a26b459a0d99e3e5dcf4394b9c9927ed966a913  frontend/src/styles.css
??  45ffc91d19342962ac52b43ba26c9a3e55c2a4ff84ebfdd3c8c3db50c16d5fa2  backend/src/main/java/com/skilldevelopment/dashboard/CompetencyDashboardController.java
??  5089c1e91adbe9db68ca31e7303bbc37da82b9d0eb60a3e8fd9b1ddcd5d798ba  backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java
??  1443a06f564bb1085b8b85d84d5164f79461213d5c1cd05b79f9d39e8c2d3dcb  backend/src/main/java/com/skilldevelopment/position/CourseController.java
??  ddd9588a0843581d48cfae6dff1ba973e6ea7d80e3b221e717382e116fcab9d3  backend/src/main/java/com/skilldevelopment/position/PositionController.java
??  3eefec6fb6f091b525bb1c521952691c94ea8c89d7153721446acfc6174d3e72  backend/src/main/java/com/skilldevelopment/position/PositionModels.java
??  d4dd9401a938317b4b5b219a0b7f18b02a3c7775de8974ee65b6c98ee4cb7b7e  backend/src/main/java/com/skilldevelopment/position/PositionService.java
??  e0bb20444779aa27e4f9577931f8837d799c37577c94a0adee37f4a50db7e35f  backend/src/main/java/com/skilldevelopment/position/RoadmapController.java
??  f8a421579fe61aee05f594fcb5562a6cd19bd3a14898e76991aa6eaf7e38dea7  backend/src/main/java/com/skilldevelopment/position/RoadmapService.java
??  61073702f9b99e792b249d6b5f561a7a5b7959962ae9f606f2f631d47299db53  backend/src/test/java/com/skilldevelopment/evidence/EvidenceValidationTest.java
??  649cfdfb3f20eb65999986f6a5e2bb74d799a15fe84362597252861d1c4334dd  backend/src/test/java/com/skilldevelopment/position/PositionGapTest.java
??  dc823bcc2cd427deb6b830dd55bd3cc1b8d1153cbf8e914d008ac1d2716db5ef  backend/src/test/java/com/skilldevelopment/position/RoadmapServiceTest.java
??  dd192e2312acedfe80461a76f1189cac3d6c8bcba48923287392e5bb5788abc9  db/08_position_framework.sql
??  5658ae53341ae808b739f586a9af72171442928438086dd130eb34e2d7048411  db/09_career_roadmap.sql
??  e710dba3502f3a62c7c2b85a061ed6f1c8d3c5ff12c15a4d85aaf7acaf234ab8  db/10_skill_evidence.sql
??  a50ca535ae1a7795bb005e7e2b524cd2fc0036ae9ddf3b3d7b1f403cb8226c66  db/11_course_catalog.sql
??  96e5fa8f8600747ddbda2e7035ad39ec8255751a5876566f52ad2b32df09d5e6  docs/API_DOCUMENTATION.md
??  017b96cbd8caa6d4770223a2f062d1061c35d0948a4e25a63919905ddea6f95d  frontend/src/app/features/dashboard/competency-dashboard.component.ts
??  e06c4002dd380c15f61329128f4ff0ef91dcfb330da03cf75ada680179334b0a  frontend/src/app/features/evidence/evidence.component.ts
??  9e5ea38b68c06fe1f6847c37676215767bd8c58a771be5e2cae3a45ec554d0b4  frontend/src/app/features/positions/course-catalog.component.ts
??  ebb16b0419520c1d952b92488b76939c08c9e4fd55aeb098883d741cf8f67c5e  frontend/src/app/features/positions/positions.component.html
??  8da1c8cbcb13705d4a45dd569a8055763aec37e87c0164449f7f9f6d8bee33f5  frontend/src/app/features/positions/positions.component.ts
??  351cff5c198a248af85524a82b429f57436249a6b45bdb22d75a0db254384ddd  frontend/src/app/features/roadmap/roadmap.component.html
??  3e34c4b9cc52351f7e733427ab40a2224e29c2aed81bc406c735bc17c4da9338  frontend/src/app/features/roadmap/roadmap.component.ts
??  04cb2c0fefa19abad73014a317e4d08d5ac221b8f8207221b8c1c7198659b8eb  frontend/src/styles/skillpath-shared.css
??  fee77c97ba2fdbce07f3432dab340d73efac79ec1ff15383aa31de378dc1410a  scripts/test-competency-mvp-qa.mjs
??  10acc54950b2b03aaa298b89862241dae42794a8c6901d7133be1dcfcd9b6a85  scripts/test-evidence-qa.mjs
??  55034bcb6c92aebbd1cf48ded595b326a679b56c5e293b133930f409daf0a396  scripts/test-mvp-browser-qa.mjs
??  4d1551cdf471be2b4f52caf70af03f7007674223b65a78eaeccb8ff252c8b7db  scripts/test-position-framework-qa.mjs
??  7226e3da8235b5b85046adeb58988e6a7b9cc2009c8e197544a4705f6c0723bf  scripts/test-roadmap-qa.mjs
??  (self)  docs/NEXT_SESSION_HANDOFF.md
```
