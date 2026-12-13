# Kiểm kê chức năng SkillPath

Trích xuất từ source trong worktree. Phụ lục là kiểm kê tĩnh và mức thực thi của từng bộ test nằm trong [TEST_REPORT.md](TEST_REPORT.md).

**38 route có màn hình**, **142 phương thức và đường dẫn API**, **288 binding thao tác**. Binding có thể dùng lại cùng handler trên nhiều màn hình.

| Vai trò | Nhóm chức năng | Route có màn hình |
| --- | ---: | ---: |
| ADMIN | 8 | 12 |
| HR | 12 | 18 |
| MANAGER | 11 | 17 |
| EMPLOYEE | 11 | 15 |

## Nhóm chức năng và truy vết

| ID | Vai trò | Module | Route | API | Bảng dữ liệu | Tiền điều kiện, quy tắc, kết quả mong đợi | Bằng chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH | GUEST ADMIN HR MANAGER EMPLOYEE | Đăng nhập, Google, OTP, phiên, hồ sơ | /login /forgot-password /profile | /api/auth /api/profile | user_accounts, user_profiles, google_login_links, password_reset_requests | Thông tin xác thực thuộc actor. OTP có hạn, giới hạn thử và dùng một lần. | [QA](TEST_REPORT.md) |
| ADMIN | ADMIN | Quản trị, tài khoản, phòng ban, Onboarding, nhật ký | /admin/dashboard /admin/users /admin/security /admin/departments /admin/manager-assignments /admin/audit | /api/admin /api/users /api/departments /api/manager-assignments | user_accounts, departments, employee_manager_assignments, admin_activity_log, manager_employee_scope | Bảo vệ ADMIN cuối. Manager cần đúng role, cùng phòng hoạt động hoặc cùng chưa xếp phòng. | [QA](TEST_REPORT.md) |
| SKILL | ADMIN HR MANAGER EMPLOYEE | Danh mục, taxonomy, đề xuất và xác nhận kỹ năng | /skills /my-skills /approvals | /api/skills /api/skill-taxonomy /api/my/skills /api/my/skill-requests /api/approvals | skills, skill_taxonomy_descriptions, skill_taxonomy_audit, skill_update_requests, skill_request_reviews, employee_skills | Cấp 1–5. Employee tự đánh giá, Manager đánh giá theo phạm vi, chỉ HR xác nhận cập nhật cấp chính thức. | [QA](TEST_REPORT.md) |
| EVIDENCE | HR MANAGER EMPLOYEE | Upload, gắn đề xuất, xem và tải minh chứng | /evidence /my-skills /approvals /hr/employees/:id /manager/employees/:id | /api/evidence | skill_evidence, skill_update_requests | PDF/JPG/PNG tối đa 5 MiB. Employee chỉ thao tác tệp của mình. Manager đọc trong scope. | [QA](TEST_REPORT.md) |
| PEOPLE | HR MANAGER | Danh sách, hồ sơ, lọc, CSV, filter đã lưu | /hr/employees /hr/employees/:id /manager/employees /manager/employees/:id /people-search | /api/hr/employees /api/manager/employees /api/people-search | user_accounts, user_profiles, employee_skills, employee_projects, people_search_filters, manager_employee_scope | Lọc scope rồi phân trang hoặc xuất. Filter cá nhân thuộc actor. | [QA](TEST_REPORT.md) |
| REPORT | ADMIN HR MANAGER EMPLOYEE | Dashboard, phân tích năng lực, báo cáo và nhu cầu đào tạo | /dashboard /admin/dashboard /hr/training /manager/development /manager/reports | /api/dashboard /api/admin/dashboard /api/hr/reports /api/hr/training-needs /api/manager/reports /api/manager/training-needs /api/my/dashboard | employee_skills, skill_update_requests, departments, career_roadmaps, employee_current_positions | Dùng cấp đã xác nhận. Tổng hợp đúng quyền trước khi tính. | [QA](TEST_REPORT.md) |
| MATRIX | ADMIN HR MANAGER EMPLOYEE | Ma trận, coverage, rủi ro, phân trang, CSV | /skill-matrix /positions | /api/skill-matrix /api/my/skills | employee_skills, skills, job_positions, manager_employee_scope | ADMIN xem tổng hợp. Employee xem dữ liệu của mình. | [QA](TEST_REPORT.md) |
| CAREER | HR EMPLOYEE | Khung năng lực, Skill Gap, vị trí, khóa học, Roadmap | /positions /roadmap /job-recommendations /hr/training | /api/positions /api/courses /api/roadmaps /api/employee-positions | job_positions, position_skill_requirements, employee_current_positions, skill_courses, career_roadmaps, career_roadmap_steps | FR-13 dùng yêu cầu đạt/tổng và ngưỡng 70% trước làm tròn. Snapshot Roadmap giữ nguyên khi khung thay đổi. | [QA](TEST_REPORT.md) |
| ASSESS | HR MANAGER EMPLOYEE | Chu kỳ, thành viên, đánh giá, nhắc hạn | /assessment-cycles /assessment-cycles/mine | /api/assessment-cycles | assessment_cycles, assessment_cycle_departments, assessment_cycle_members, assessment_cycle_reviews | HR tạo. Manager ghi trong phạm vi hiện hành. Employee xem chu kỳ cá nhân. | [QA](TEST_REPORT.md) |
| PROJECT | EMPLOYEE HR MANAGER | Lịch sử tự khai và lịch sử nguồn Staffing | /projects /hr/employees/:id /manager/employees/:id | /api/my/projects /api/hr/employees /api/manager/employees | employee_projects, employee_project_skills, staffing_project_history | Employee chỉ chỉnh mục tự khai. Lịch sử Staffing phát sinh khi hoàn thành phân công. | [QA](TEST_REPORT.md) |
| STAFF | ADMIN HR MANAGER EMPLOYEE | Dự án, vai trò, matching, đề xuất, shortlist, phân công và lịch sử | /staffing/projects /staffing/projects/:id /staffing/dashboard /staffing/proposals /staffing/my-proposals /staffing/assignments /staffing/me | /api/staffing | staffing_projects, staffing_roles, staffing_requirements, staffing_shortlist, staffing_proposals, staffing_proposal_events, staffing_assignments, staffing_assignment_events | HR quyết định. Manager đề xuất theo scope. Employee xem bản thân. Giới hạn suất và công suất 100%. | [QA](TEST_REPORT.md) |
| WORK | ADMIN HR MANAGER EMPLOYEE | Hàng đợi công việc, điều hướng và vận hành | /work-center | /api/work-center | notification_channel_delivery, skill_update_requests, staffing_proposals, assessment_cycles, user_accounts | Mỗi task phản ánh nguồn theo quyền. Đọc thông báo không hoàn thành công việc. | [QA](TEST_REPORT.md) |
| NOTIFY | ADMIN HR MANAGER EMPLOYEE | Bell, phân trang, đếm, đánh dấu đã đọc, RabbitMQ, email | /notifications | /api/notifications | notification_outbox, notification_channel_delivery, in_app_notifications, notification_delivery_errors | JWT xác định người nhận. Consumer idempotent. Workflow email có cờ riêng. | [QA](TEST_REPORT.md) |

## Angular routes

| Route | Vai trò | Màn hình / điều hướng | Component | Trạng thái kiểm kê |
| --- | --- | --- | --- | --- |
| /forgot-password | GUEST | Quên mật khẩu | [features/auth/forgot-password/forgot-password.component](../frontend/src/app/features/auth/forgot-password/forgot-password.component.ts) | SOURCE |
| / | ADMIN, HR, MANAGER, EMPLOYEE | → /dashboard | Router | SOURCE |
| /login | GUEST | Đăng nhập | [features/auth/login/login.component](../frontend/src/app/features/auth/login/login.component.ts) | SOURCE |
| / | ADMIN, HR, MANAGER, EMPLOYEE | Shell | [layout/app-shell.component](../frontend/src/app/layout/app-shell.component.ts) | SOURCE |
| /work-center | ADMIN, HR, MANAGER, EMPLOYEE | Trung tâm công việc | [shared/work-center.component](../frontend/src/app/shared/work-center.component.ts) | SOURCE |
| /notifications | ADMIN, HR, MANAGER, EMPLOYEE | Thông báo | [shared/notification-center.component](../frontend/src/app/shared/notification-center.component.ts) | SOURCE |
| /staffing/projects | HR, MANAGER, EMPLOYEE | Dự án nội bộ | [features/staffing/staffing-projects.component](../frontend/src/app/features/staffing/staffing-projects.component.ts) | SOURCE |
| /staffing/projects/:id | HR, MANAGER, EMPLOYEE | Chi tiết dự án nội bộ | [features/staffing/staffing-project-detail.component](../frontend/src/app/features/staffing/staffing-project-detail.component.ts) | SOURCE |
| /staffing/dashboard | ADMIN, HR | Tổng quan phân bổ nhân sự | [features/staffing/staffing-dashboard.component](../frontend/src/app/features/staffing/staffing-dashboard.component.ts) | SOURCE |
| /staffing/proposals | HR | Đề xuất nhân sự | [features/staffing/staffing-proposals.component](../frontend/src/app/features/staffing/staffing-proposals.component.ts) | SOURCE |
| /staffing/my-proposals | MANAGER | Đề xuất của tôi | [features/staffing/staffing-proposals.component](../frontend/src/app/features/staffing/staffing-proposals.component.ts) | SOURCE |
| /staffing/assignments | HR, MANAGER | Phân công nhân sự | [features/staffing/staffing-assignments.component](../frontend/src/app/features/staffing/staffing-assignments.component.ts) | SOURCE |
| /staffing/me | EMPLOYEE | Phân công của tôi | [features/staffing/staffing-assignments.component](../frontend/src/app/features/staffing/staffing-assignments.component.ts) | SOURCE |
| /manager/employees | MANAGER | Quản lý nhân viên | [features/hr/hr-employees.component](../frontend/src/app/features/hr/hr-employees.component.ts) | SOURCE |
| /manager/employees/:id | MANAGER | Hồ sơ nhân viên | [features/hr/hr-employees.component](../frontend/src/app/features/hr/hr-employees.component.ts) | SOURCE |
| /manager/development | MANAGER | Phát triển năng lực | [features/manager/manager-report.component](../frontend/src/app/features/manager/manager-report.component.ts) | SOURCE |
| /manager/reports | MANAGER | Báo cáo năng lực nhân viên | [features/manager/manager-report.component](../frontend/src/app/features/manager/manager-report.component.ts) | SOURCE |
| /hr/employees | HR | Hồ sơ nhân viên | [features/hr/hr-employees.component](../frontend/src/app/features/hr/hr-employees.component.ts) | SOURCE |
| /hr/employees/:id | HR | Hồ sơ nhân viên | [features/hr/hr-employees.component](../frontend/src/app/features/hr/hr-employees.component.ts) | SOURCE |
| /hr/training | HR | Nhu cầu đào tạo | [features/hr/hr-training.component](../frontend/src/app/features/hr/hr-training.component.ts) | SOURCE |
| /profile | ADMIN, HR, MANAGER, EMPLOYEE | Hồ sơ cá nhân | [features/profile/profile.component](../frontend/src/app/features/profile/profile.component.ts) | SOURCE |
| /roadmap | EMPLOYEE | Lộ trình phát triển | [features/roadmap/roadmap.component](../frontend/src/app/features/roadmap/roadmap.component.ts) | SOURCE |
| /positions | HR, EMPLOYEE | Khung năng lực và Skill Gap | [features/positions/positions.component](../frontend/src/app/features/positions/positions.component.ts) | SOURCE |
| /dashboard | HR, MANAGER, EMPLOYEE | Tổng quan | [features/dashboard/dashboard.component](../frontend/src/app/features/dashboard/dashboard.component.ts) | SOURCE |
| /skills | ADMIN, HR, MANAGER, EMPLOYEE | Danh mục kỹ năng | [features/skills/skills-page.component](../frontend/src/app/features/skills/skills-page.component.ts) | SOURCE |
| /evidence | EMPLOYEE | Chứng chỉ và minh chứng | [features/evidence/employee-evidence.component](../frontend/src/app/features/evidence/employee-evidence.component.ts) | SOURCE |
| /projects | EMPLOYEE | Lịch sử dự án | [features/employee/projects.component](../frontend/src/app/features/employee/projects.component.ts) | SOURCE |
| /job-recommendations | EMPLOYEE | Gợi ý vị trí công việc | [features/employee/job-recommendations.component](../frontend/src/app/features/employee/job-recommendations.component.ts) | SOURCE |
| /my-skills | EMPLOYEE | Kỹ năng của tôi | [features/my-skills/my-skills.component](../frontend/src/app/features/my-skills/my-skills.component.ts) | SOURCE |
| /skill-matrix | ADMIN, HR, MANAGER | Ma trận kỹ năng | [features/skill-matrix/matrix-page.component](../frontend/src/app/features/skill-matrix/matrix-page.component.ts) | SOURCE |
| /people-search | HR, MANAGER | Tìm kiếm nhân sự | [features/people-search/people-search.component](../frontend/src/app/features/people-search/people-search.component.ts) | SOURCE |
| /assessment-cycles/mine | EMPLOYEE | Chu kỳ đánh giá của tôi | [features/assessment/my-assessment-cycles.component](../frontend/src/app/features/assessment/my-assessment-cycles.component.ts) | SOURCE |
| /assessment-cycles | HR, MANAGER | Chu kỳ đánh giá | [features/assessment/assessment-cycles.component](../frontend/src/app/features/assessment/assessment-cycles.component.ts) | SOURCE |
| /approvals | HR, MANAGER | Xét duyệt kỹ năng | [features/approvals/approvals.component](../frontend/src/app/features/approvals/approvals.component.ts) | SOURCE |
| /admin/dashboard | ADMIN | Tổng quan quản trị | [features/admin/admin-dashboard.component](../frontend/src/app/features/admin/admin-dashboard.component.ts) | SOURCE |
| /admin/audit | ADMIN | Nhật ký hoạt động | [features/admin/admin-audit.component](../frontend/src/app/features/admin/admin-audit.component.ts) | SOURCE |
| /admin/security | ADMIN | Bảo mật tài khoản | [features/admin/admin-security.component](../frontend/src/app/features/admin/admin-security.component.ts) | SOURCE |
| /admin/departments | ADMIN | Quản lý phòng ban | [features/users/department-management.component](../frontend/src/app/features/users/department-management.component.ts) | SOURCE |
| /admin/manager-assignments | ADMIN | Phân công Manager | [features/users/manager-assignment.component](../frontend/src/app/features/users/manager-assignment.component.ts) | SOURCE |
| /admin/users | ADMIN | Quản lý tài khoản | [features/users/user-management.component](../frontend/src/app/features/users/user-management.component.ts) | SOURCE |
| /** | ADMIN, HR, MANAGER, EMPLOYEE | → /dashboard | Router | SOURCE |

## REST API

| Thao tác | Nguồn | Handler | Quyền controller | Trạng thái kiểm kê |
| --- | --- | --- | --- | --- |
| GET /api/admin/audit | [AdminAuditController.java:54](../backend/src/main/java/com/skilldevelopment/admin/AdminAuditController.java#L54) | list | hasRole('ADMIN') | SOURCE |
| GET /api/admin/dashboard | [AdminDashboardController.java:25](../backend/src/main/java/com/skilldevelopment/dashboard/AdminDashboardController.java#L25) | overview | hasRole('ADMIN') | SOURCE |
| GET /api/approvals | [ApprovalController.java:51](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L51) | pending | hasAnyRole('MANAGER','HR') | SOURCE |
| POST /api/approvals/{requestId}/hr-review | [ApprovalController.java:163](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L163) | reviewHr | hasRole('HR') | SOURCE |
| POST /api/approvals/{requestId}/manager-review | [ApprovalController.java:130](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L130) | reviewManager | hasRole('MANAGER') | SOURCE |
| POST /api/approvals/{requestId}/request-evidence | [ApprovalController.java:204](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L204) | requestEvidence | hasAnyRole('MANAGER','HR') | SOURCE |
| GET /api/approvals/hr | [ApprovalController.java:73](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L73) | hrQueue | hasRole('HR') | SOURCE |
| GET /api/approvals/hr/skills | [ApprovalController.java:123](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L123) | hrSkills | hasRole('HR') | SOURCE |
| GET /api/approvals/manager | [ApprovalController.java:89](../backend/src/main/java/com/skilldevelopment/approval/ApprovalController.java#L89) | managerQueue | hasRole('MANAGER') | SOURCE |
| GET /api/assessment-cycles | [AssessmentController.java:28](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L28) | list | hasAnyRole('HR','MANAGER') | SOURCE |
| POST /api/assessment-cycles | [AssessmentController.java:21](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L21) | create | hasRole('HR') | SOURCE |
| GET /api/assessment-cycles/{id}/members | [AssessmentController.java:42](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L42) | members | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/assessment-cycles/{id}/members/{employee}/reviews | [AssessmentController.java:50](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L50) | history | hasAnyRole('HR','MANAGER') | SOURCE |
| POST /api/assessment-cycles/{id}/members/{employee}/reviews | [AssessmentController.java:56](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L56) | assess | hasRole('MANAGER') | SOURCE |
| GET /api/assessment-cycles/mine | [AssessmentController.java:36](../backend/src/main/java/com/skilldevelopment/assessment/AssessmentController.java#L36) | me | hasRole('EMPLOYEE') | SOURCE |
| POST /api/auth/google | [GoogleLoginController.java:65](../backend/src/main/java/com/skilldevelopment/auth/GoogleLoginController.java#L65) | signIn | SecurityConfig / phương thức | SOURCE |
| GET /api/auth/google/config | [GoogleLoginController.java:60](../backend/src/main/java/com/skilldevelopment/auth/GoogleLoginController.java#L60) | config | SecurityConfig / phương thức | SOURCE |
| POST /api/auth/login | [AuthController.java:15](../backend/src/main/java/com/skilldevelopment/auth/AuthController.java#L15) | login | SecurityConfig / phương thức | SOURCE |
| GET /api/auth/me | [AuthController.java:20](../backend/src/main/java/com/skilldevelopment/auth/AuthController.java#L20) | me | SecurityConfig / phương thức | SOURCE |
| POST /api/auth/password/forgot | [PasswordResetController.java:83](../backend/src/main/java/com/skilldevelopment/auth/PasswordResetController.java#L83) | forgot | SecurityConfig / phương thức | SOURCE |
| POST /api/auth/password/reset | [PasswordResetController.java:181](../backend/src/main/java/com/skilldevelopment/auth/PasswordResetController.java#L181) | reset | SecurityConfig / phương thức | SOURCE |
| POST /api/auth/password/verify | [PasswordResetController.java:144](../backend/src/main/java/com/skilldevelopment/auth/PasswordResetController.java#L144) | verify | SecurityConfig / phương thức | SOURCE |
| GET /api/courses | [CourseController.java:34](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L34) | courses | hasRole('HR') | SOURCE |
| POST /api/courses | [CourseController.java:42](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L42) | create | hasRole('HR') | SOURCE |
| PUT /api/courses/{id} | [CourseController.java:47](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L47) | update | hasRole('HR') | SOURCE |
| GET /api/dashboard/competencies | [CompetencyDashboardController.java:31](../backend/src/main/java/com/skilldevelopment/dashboard/CompetencyDashboardController.java#L31) | competencies | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/dashboard/competencies/departments | [CompetencyDashboardController.java:23](../backend/src/main/java/com/skilldevelopment/dashboard/CompetencyDashboardController.java#L23) | departments | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/departments | [DepartmentController.java:76](../backend/src/main/java/com/skilldevelopment/department/DepartmentController.java#L76) | list | hasRole('ADMIN') | SOURCE |
| POST /api/departments | [DepartmentController.java:112](../backend/src/main/java/com/skilldevelopment/department/DepartmentController.java#L112) | create | hasRole('ADMIN') | SOURCE |
| GET /api/departments/{id} | [DepartmentController.java:84](../backend/src/main/java/com/skilldevelopment/department/DepartmentController.java#L84) | details | hasRole('ADMIN') | SOURCE |
| PUT /api/departments/{id} | [DepartmentController.java:128](../backend/src/main/java/com/skilldevelopment/department/DepartmentController.java#L128) | update | hasRole('ADMIN') | SOURCE |
| PUT /api/departments/members/{accountId} | [DepartmentController.java:147](../backend/src/main/java/com/skilldevelopment/department/DepartmentController.java#L147) | move | hasRole('ADMIN') | SOURCE |
| GET /api/employee-positions | [CourseController.java:76](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L76) | employeePositions | hasRole('HR') | SOURCE |
| PUT /api/employee-positions/{employee} | [CourseController.java:87](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L87) | assign | hasRole('HR') | SOURCE |
| GET /api/employee-positions/me | [CourseController.java:104](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L104) | mine | hasRole('EMPLOYEE') | SOURCE |
| GET /api/evidence | [EvidenceController.java:99](../backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java#L99) | list | hasAnyRole('EMPLOYEE','MANAGER','HR') | SOURCE |
| POST /api/evidence | [EvidenceController.java:39](../backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java#L39) | upload | hasRole('EMPLOYEE') | SOURCE |
| GET /api/evidence/{id}/file | [EvidenceController.java:112](../backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java#L112) | download | hasAnyRole('EMPLOYEE','MANAGER','HR') | SOURCE |
| PUT /api/evidence/{id}/request | [EvidenceController.java:68](../backend/src/main/java/com/skilldevelopment/evidence/EvidenceController.java#L68) | link | hasRole('EMPLOYEE') | SOURCE |
| GET /api/health | [HealthController.java:16](../backend/src/main/java/com/skilldevelopment/health/HealthController.java#L16) | health | SecurityConfig / phương thức | SOURCE |
| GET /api/hr/departments | [HrEmployeesController.java:19](../backend/src/main/java/com/skilldevelopment/hr/HrEmployeesController.java#L19) | departments | hasRole('HR') | SOURCE |
| GET /api/hr/employees | [HrEmployeesController.java:22](../backend/src/main/java/com/skilldevelopment/hr/HrEmployeesController.java#L22) | list | hasRole('HR') | SOURCE |
| GET /api/hr/employees/{id} | [HrEmployeesController.java:33](../backend/src/main/java/com/skilldevelopment/hr/HrEmployeesController.java#L33) | profile | hasRole('HR') | SOURCE |
| GET /api/hr/reports | [HrReportsController.java:69](../backend/src/main/java/com/skilldevelopment/dashboard/HrReportsController.java#L69) | report | hasRole('HR') | SOURCE |
| GET /api/hr/reports.csv | [HrReportsController.java:76](../backend/src/main/java/com/skilldevelopment/dashboard/HrReportsController.java#L76) | csv | hasRole('HR') | SOURCE |
| GET /api/hr/training-needs | [HrReportsController.java:55](../backend/src/main/java/com/skilldevelopment/dashboard/HrReportsController.java#L55) | training | hasRole('HR') | SOURCE |
| GET /api/manager-assignments | [ManagerAssignmentController.java:39](../backend/src/main/java/com/skilldevelopment/approval/ManagerAssignmentController.java#L39) | list | hasRole('ADMIN') | SOURCE |
| GET /api/manager-assignments/{employeeId} | [ManagerAssignmentController.java:45](../backend/src/main/java/com/skilldevelopment/approval/ManagerAssignmentController.java#L45) | details | hasRole('ADMIN') | SOURCE |
| PUT /api/manager-assignments/{employeeId} | [ManagerAssignmentController.java:62](../backend/src/main/java/com/skilldevelopment/approval/ManagerAssignmentController.java#L62) | assign | hasRole('ADMIN') | SOURCE |
| GET /api/manager/employees | [ManagerEmployeesController.java:18](../backend/src/main/java/com/skilldevelopment/people/ManagerEmployeesController.java#L18) | list | hasRole('MANAGER') | SOURCE |
| GET /api/manager/employees/{id} | [ManagerEmployeesController.java:30](../backend/src/main/java/com/skilldevelopment/people/ManagerEmployeesController.java#L30) | profile | hasRole('MANAGER') | SOURCE |
| GET /api/manager/reports | [ManagerReportsController.java:98](../backend/src/main/java/com/skilldevelopment/dashboard/ManagerReportsController.java#L98) | report | hasRole('MANAGER') | SOURCE |
| GET /api/manager/reports.csv | [ManagerReportsController.java:135](../backend/src/main/java/com/skilldevelopment/dashboard/ManagerReportsController.java#L135) | csv | hasRole('MANAGER') | SOURCE |
| GET /api/manager/training-needs | [ManagerReportsController.java:107](../backend/src/main/java/com/skilldevelopment/dashboard/ManagerReportsController.java#L107) | training | hasRole('MANAGER') | SOURCE |
| GET /api/my/dashboard | [EmployeeDashboardController.java:51](../backend/src/main/java/com/skilldevelopment/profile/EmployeeDashboardController.java#L51) | dashboard | hasRole('EMPLOYEE') | SOURCE |
| GET /api/my/employment | [EmployeeDashboardController.java:45](../backend/src/main/java/com/skilldevelopment/profile/EmployeeDashboardController.java#L45) | employment | hasRole('EMPLOYEE') | SOURCE |
| GET /api/my/projects | [MyProjectsController.java:20](../backend/src/main/java/com/skilldevelopment/people/MyProjectsController.java#L20) | list | hasRole('EMPLOYEE') | SOURCE |
| POST /api/my/projects | [MyProjectsController.java:25](../backend/src/main/java/com/skilldevelopment/people/MyProjectsController.java#L25) | create | hasRole('EMPLOYEE') | SOURCE |
| DELETE /api/my/projects/{id} | [MyProjectsController.java:38](../backend/src/main/java/com/skilldevelopment/people/MyProjectsController.java#L38) | delete | hasRole('EMPLOYEE') | SOURCE |
| PUT /api/my/projects/{id} | [MyProjectsController.java:31](../backend/src/main/java/com/skilldevelopment/people/MyProjectsController.java#L31) | update | hasRole('EMPLOYEE') | SOURCE |
| GET /api/my/skill-requests | [MySkillController.java:59](../backend/src/main/java/com/skilldevelopment/profile/MySkillController.java#L59) | myRequests | hasRole('EMPLOYEE') | SOURCE |
| POST /api/my/skill-requests | [MySkillController.java:88](../backend/src/main/java/com/skilldevelopment/profile/MySkillController.java#L88) | submit | hasRole('EMPLOYEE') | SOURCE |
| POST /api/my/skill-requests/{id}/resubmit | [MySkillController.java:117](../backend/src/main/java/com/skilldevelopment/profile/MySkillController.java#L117) | resubmit | hasRole('EMPLOYEE') | SOURCE |
| GET /api/my/skill-review-readiness | [MySkillController.java:79](../backend/src/main/java/com/skilldevelopment/profile/MySkillController.java#L79) | reviewReadiness | hasRole('EMPLOYEE') | SOURCE |
| GET /api/my/skills | [MySkillController.java:53](../backend/src/main/java/com/skilldevelopment/profile/MySkillController.java#L53) | myConfirmedSkills | hasRole('EMPLOYEE') | SOURCE |
| GET /api/notifications | [NotificationCenterController.java:41](../backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java#L41) | list | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| PUT /api/notifications/{id}/read | [NotificationCenterController.java:69](../backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java#L69) | read | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| PUT /api/notifications/read-all | [NotificationCenterController.java:79](../backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java#L79) | readAll | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/notifications/unread-count | [NotificationCenterController.java:64](../backend/src/main/java/com/skilldevelopment/notification/NotificationCenterController.java#L64) | count | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/people-search | [PeopleSearchResource.java:25](../backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java#L25) | search | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/people-search/export | [PeopleSearchResource.java:32](../backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java#L32) | export | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/people-search/saved | [PeopleSearchResource.java:40](../backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java#L40) | saved | hasAnyRole('HR','MANAGER') | SOURCE |
| POST /api/people-search/saved | [PeopleSearchResource.java:48](../backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java#L48) | save | hasAnyRole('HR','MANAGER') | SOURCE |
| DELETE /api/people-search/saved/{id} | [PeopleSearchResource.java:54](../backend/src/main/java/com/skilldevelopment/people/PeopleSearchResource.java#L54) | delete | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/positions | [PositionController.java:18](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L18) | list | hasAnyRole('HR','EMPLOYEE','MANAGER') | SOURCE |
| POST /api/positions | [PositionController.java:34](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L34) | create | hasRole('HR') | SOURCE |
| GET /api/positions/{id} | [PositionController.java:30](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L30) | get | hasRole('HR') | SOURCE |
| PUT /api/positions/{id} | [PositionController.java:39](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L39) | update | hasRole('HR') | SOURCE |
| GET /api/positions/{id}/gap | [PositionController.java:45](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L45) | gap | hasRole('EMPLOYEE') | SOURCE |
| GET /api/positions/{id}/gap/courses | [CourseController.java:115](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L115) | gapCourses | hasRole('EMPLOYEE') | SOURCE |
| GET /api/positions/recommendations | [PositionController.java:24](../backend/src/main/java/com/skilldevelopment/position/PositionController.java#L24) | recommendations | hasRole('EMPLOYEE') | SOURCE |
| POST /api/profile/avatar-thumbnails | [AvatarController.java:54](../backend/src/main/java/com/skilldevelopment/profile/AvatarController.java#L54) | thumbnails | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/profile/me | [UserProfileController.java:46](../backend/src/main/java/com/skilldevelopment/profile/UserProfileController.java#L46) | me | SecurityConfig / phương thức | SOURCE |
| PUT /api/profile/me | [UserProfileController.java:52](../backend/src/main/java/com/skilldevelopment/profile/UserProfileController.java#L52) | save | SecurityConfig / phương thức | SOURCE |
| DELETE /api/profile/me/avatar | [AvatarController.java:48](../backend/src/main/java/com/skilldevelopment/profile/AvatarController.java#L48) | delete | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/profile/me/avatar | [AvatarController.java:35](../backend/src/main/java/com/skilldevelopment/profile/AvatarController.java#L35) | own | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| PUT /api/profile/me/avatar | [AvatarController.java:42](../backend/src/main/java/com/skilldevelopment/profile/AvatarController.java#L42) | upload | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/roadmaps | [RoadmapController.java:22](../backend/src/main/java/com/skilldevelopment/position/RoadmapController.java#L22) | mine | hasRole('EMPLOYEE') | SOURCE |
| POST /api/roadmaps | [RoadmapController.java:26](../backend/src/main/java/com/skilldevelopment/position/RoadmapController.java#L26) | create | hasRole('EMPLOYEE') | SOURCE |
| GET /api/roadmaps/{id} | [RoadmapController.java:32](../backend/src/main/java/com/skilldevelopment/position/RoadmapController.java#L32) | get | hasAnyRole('EMPLOYEE','MANAGER','HR') | SOURCE |
| GET /api/roadmaps/{id}/courses | [CourseController.java:136](../backend/src/main/java/com/skilldevelopment/position/CourseController.java#L136) | suggestions | hasAnyRole('EMPLOYEE','MANAGER') | SOURCE |
| PUT /api/roadmaps/{id}/steps/{stepId} | [RoadmapController.java:44](../backend/src/main/java/com/skilldevelopment/position/RoadmapController.java#L44) | change | hasRole('EMPLOYEE') | SOURCE |
| GET /api/roadmaps/employees/{employeeId} | [RoadmapController.java:38](../backend/src/main/java/com/skilldevelopment/position/RoadmapController.java#L38) | listForEmployee | hasAnyRole('MANAGER','HR') | SOURCE |
| GET /api/skill-matrix | [MatrixController.java:26](../backend/src/main/java/com/skilldevelopment/matrix/MatrixController.java#L26) | matrix | hasAnyRole('ADMIN','HR','MANAGER') | SOURCE |
| GET /api/skill-matrix/export.csv | [MatrixController.java:41](../backend/src/main/java/com/skilldevelopment/matrix/MatrixController.java#L41) | export | hasAnyRole('ADMIN','HR','MANAGER') | SOURCE |
| GET /api/skill-matrix/filter-options | [MatrixController.java:36](../backend/src/main/java/com/skilldevelopment/matrix/MatrixController.java#L36) | options | hasAnyRole('ADMIN','HR','MANAGER') | SOURCE |
| GET /api/skill-taxonomy | [SkillTaxonomyController.java:25](../backend/src/main/java/com/skilldevelopment/skill/SkillTaxonomyController.java#L25) | definitions | SecurityConfig / phương thức | SOURCE |
| PUT /api/skill-taxonomy/{code} | [SkillTaxonomyController.java:31](../backend/src/main/java/com/skilldevelopment/skill/SkillTaxonomyController.java#L31) | update | hasRole('HR') | SOURCE |
| GET /api/skills | [SkillController.java:11](../backend/src/main/java/com/skilldevelopment/skill/SkillController.java#L11) | list | SecurityConfig / phương thức | SOURCE |
| POST /api/skills | [SkillWriteController.java:15](../backend/src/main/java/com/skilldevelopment/skill/SkillWriteController.java#L15) | create | hasAnyRole('ADMIN','HR') | SOURCE |
| DELETE /api/skills/{id} | [SkillWriteController.java:26](../backend/src/main/java/com/skilldevelopment/skill/SkillWriteController.java#L26) | deactivate | hasAnyRole('ADMIN','HR') | SOURCE |
| PUT /api/skills/{id} | [SkillWriteController.java:21](../backend/src/main/java/com/skilldevelopment/skill/SkillWriteController.java#L21) | update | hasAnyRole('ADMIN','HR') | SOURCE |
| GET /api/staffing/assignments | [StaffingController.java:169](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L169) | teamAssignments | hasAnyRole('HR','MANAGER') | SOURCE |
| PUT /api/staffing/assignments/{id} | [StaffingController.java:148](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L148) | editAssignment | hasRole('HR') | SOURCE |
| PUT /api/staffing/assignments/{id}/status | [StaffingController.java:155](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L155) | finishAssignment | hasRole('HR') | SOURCE |
| GET /api/staffing/assignments/filter-options | [StaffingController.java:176](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L176) | assignmentFilterOptions | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/staffing/catalog | [StaffingController.java:29](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L29) | catalog | hasRole('HR') | SOURCE |
| GET /api/staffing/dashboard | [StaffingController.java:196](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L196) | dashboard | hasAnyRole('ADMIN','HR') | SOURCE |
| GET /api/staffing/me | [StaffingController.java:182](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L182) | myAssignments | hasRole('EMPLOYEE') | SOURCE |
| GET /api/staffing/my-proposals | [StaffingController.java:108](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L108) | myProposals | hasRole('MANAGER') | SOURCE |
| GET /api/staffing/projects | [ProjectController.java:23](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L23) | list | hasAnyRole('HR','MANAGER','EMPLOYEE') | SOURCE |
| POST /api/staffing/projects | [ProjectController.java:37](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L37) | create | hasRole('HR') | SOURCE |
| GET /api/staffing/projects/{id} | [ProjectController.java:31](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L31) | details | hasAnyRole('HR','MANAGER','EMPLOYEE') | SOURCE |
| PUT /api/staffing/projects/{id} | [ProjectController.java:44](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L44) | update | hasRole('HR') | SOURCE |
| GET /api/staffing/projects/{id}/assignments | [StaffingController.java:162](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L162) | projectAssignments | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/staffing/projects/{id}/history | [StaffingController.java:189](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L189) | history | hasRole('HR') | SOURCE |
| POST /api/staffing/projects/{id}/roles | [ProjectController.java:58](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L58) | createRole | hasRole('HR') | SOURCE |
| PUT /api/staffing/projects/{id}/roles/{role} | [ProjectController.java:66](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L66) | updateRole | hasRole('HR') | SOURCE |
| PUT /api/staffing/projects/{id}/status | [ProjectController.java:51](../backend/src/main/java/com/skilldevelopment/staffing/ProjectController.java#L51) | transition | hasRole('HR') | SOURCE |
| GET /api/staffing/proposals | [StaffingController.java:98](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L98) | proposals | hasRole('HR') | SOURCE |
| POST /api/staffing/proposals/{id}/assignment | [StaffingController.java:132](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L132) | assignProposal | hasRole('HR') | SOURCE |
| PUT /api/staffing/proposals/{id}/decision | [StaffingController.java:125](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L125) | decideProposal | hasRole('HR') | SOURCE |
| GET /api/staffing/proposals/{id}/history | [StaffingController.java:118](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L118) | proposalHistory | hasAnyRole('HR','MANAGER') | SOURCE |
| POST /api/staffing/roles/{role}/assignments/{employee} | [StaffingController.java:140](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L140) | assign | hasRole('HR') | SOURCE |
| GET /api/staffing/roles/{role}/candidates | [StaffingController.java:33](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L33) | candidates | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/staffing/roles/{role}/matching | [StaffingController.java:43](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L43) | advancedCandidates | hasAnyRole('HR','MANAGER') | SOURCE |
| POST /api/staffing/roles/{role}/matching/compare | [StaffingController.java:54](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L54) | compare | hasAnyRole('HR','MANAGER') | SOURCE |
| GET /api/staffing/roles/{role}/my-advanced-match | [StaffingController.java:61](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L61) | advancedSelf | hasRole('EMPLOYEE') | SOURCE |
| GET /api/staffing/roles/{role}/my-match | [StaffingController.java:68](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L68) | selfMatch | hasRole('EMPLOYEE') | SOURCE |
| PUT /api/staffing/roles/{role}/proposals/{employee} | [StaffingController.java:90](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L90) | propose | hasRole('MANAGER') | SOURCE |
| DELETE /api/staffing/roles/{role}/shortlist/{employee} | [StaffingController.java:82](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L82) | remove | hasRole('HR') | SOURCE |
| PUT /api/staffing/roles/{role}/shortlist/{employee} | [StaffingController.java:74](../backend/src/main/java/com/skilldevelopment/staffing/StaffingController.java#L74) | shortlist | hasRole('HR') | SOURCE |
| GET /api/users | [UserAdminController.java:50](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L50) | list | hasRole('ADMIN') | SOURCE |
| POST /api/users | [UserAdminController.java:68](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L68) | create | hasRole('ADMIN') | SOURCE |
| PUT /api/users/{id} | [UserAdminController.java:89](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L89) | update | hasRole('ADMIN') | SOURCE |
| PUT /api/users/{id}/role | [UserAdminController.java:109](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L109) | updateRole | hasRole('ADMIN') | SOURCE |
| POST /api/users/{id}/sessions/revoke | [UserAdminController.java:133](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L133) | revokeSessions | hasRole('ADMIN') | SOURCE |
| PUT /api/users/{id}/status | [UserAdminController.java:103](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L103) | updateStatus | hasRole('ADMIN') | SOURCE |
| GET /api/users/picker | [AdminDirectory.java:26](../backend/src/main/java/com/skilldevelopment/admin/AdminDirectory.java#L26) | search | hasRole('ADMIN') | SOURCE |
| GET /api/users/search | [UserAdminController.java:56](../backend/src/main/java/com/skilldevelopment/auth/UserAdminController.java#L56) | search | hasRole('ADMIN') | SOURCE |
| GET /api/work-center | [WorkCenterController.java:143](../backend/src/main/java/com/skilldevelopment/notification/WorkCenterController.java#L143) | page | hasAnyRole('ADMIN','HR','MANAGER','EMPLOYEE') | SOURCE |
| GET /api/work-center/messaging | [WorkCenterController.java:171](../backend/src/main/java/com/skilldevelopment/notification/WorkCenterController.java#L171) | health | hasRole('ADMIN') | SOURCE |

## Thao tác giao diện

| Nguồn | Sự kiện | Handler | Trạng thái kiểm kê |
| --- | --- | --- | --- |
| [app.component.html:8](../frontend/src/app/app.component.html#L8) | click | navigateTo('overview') | SOURCE |
| [app.component.html:9](../frontend/src/app/app.component.html#L9) | click | navigateTo('skills') | SOURCE |
| [app.component.html:10](../frontend/src/app/app.component.html#L10) | click | navigateTo('users') | SOURCE |
| [app.component.html:15](../frontend/src/app/app.component.html#L15) | click | logout() | SOURCE |
| [app.component.html:23](../frontend/src/app/app.component.html#L23) | click | refresh() | SOURCE |
| [app.component.html:38](../frontend/src/app/app.component.html#L38) | click | openCreate() | SOURCE |
| [app.component.html:43](../frontend/src/app/app.component.html#L43) | click | selectCategory('ALL') | SOURCE |
| [app.component.html:43](../frontend/src/app/app.component.html#L43) | click | selectCategory('TECHNICAL') | SOURCE |
| [app.component.html:43](../frontend/src/app/app.component.html#L43) | click | selectCategory('SOFT') | SOURCE |
| [app.component.html:45](../frontend/src/app/app.component.html#L45) | click | noticeMessage.set('') | SOURCE |
| [app.component.html:55](../frontend/src/app/app.component.html#L55) | click | openEdit(skill) | SOURCE |
| [app.component.html:55](../frontend/src/app/app.component.html#L55) | click | askDelete(skill) | SOURCE |
| [app.component.html:81](../frontend/src/app/app.component.html#L81) | click | cancelDelete() | SOURCE |
| [app.component.html:81](../frontend/src/app/app.component.html#L81) | click | deleteSkill() | SOURCE |
| [admin-audit.component.html:3](../frontend/src/app/features/admin/admin-audit.component.html#L3) | ngSubmit | search() | SOURCE |
| [admin-audit.component.html:54](../frontend/src/app/features/admin/admin-audit.component.html#L54) | click | load(page.page - 1) | SOURCE |
| [admin-audit.component.html:56](../frontend/src/app/features/admin/admin-audit.component.html#L56) | click | load(page.page + 1) | SOURCE |
| [admin-dashboard.component.html:4](../frontend/src/app/features/admin/admin-dashboard.component.html#L4) | click | load() | SOURCE |
| [admin-security.component.html:5](../frontend/src/app/features/admin/admin-security.component.html#L5) | ngSubmit | search() | SOURCE |
| [admin-security.component.html:16](../frontend/src/app/features/admin/admin-security.component.html#L16) | click | load(result()?.page ?? 0) | SOURCE |
| [admin-security.component.html:38](../frontend/src/app/features/admin/admin-security.component.html#L38) | click | revoke(user) | SOURCE |
| [admin-security.component.html:39](../frontend/src/app/features/admin/admin-security.component.html#L39) | click | cancel() | SOURCE |
| [admin-security.component.html:43](../frontend/src/app/features/admin/admin-security.component.html#L43) | click | confirm(user) | SOURCE |
| [admin-security.component.html:52](../frontend/src/app/features/admin/admin-security.component.html#L52) | click | load(page.page - 1) | SOURCE |
| [admin-security.component.html:54](../frontend/src/app/features/admin/admin-security.component.html#L54) | click | load(page.page + 1) | SOURCE |
| [approvals.component.html:9](../frontend/src/app/features/approvals/approvals.component.html#L9) | click | reload() | SOURCE |
| [approvals.component.html:16](../frontend/src/app/features/approvals/approvals.component.html#L16) | click | clearFocus() | SOURCE |
| [approvals.component.html:19](../frontend/src/app/features/approvals/approvals.component.html#L19) | click | loadFilters() | SOURCE |
| [approvals.component.html:21](../frontend/src/app/features/approvals/approvals.component.html#L21) | ngSubmit | applyFilters() | SOURCE |
| [approvals.component.html:76](../frontend/src/app/features/approvals/approvals.component.html#L76) | click | choose(request, true) | SOURCE |
| [approvals.component.html:77](../frontend/src/app/features/approvals/approvals.component.html#L77) | click | choose(request, false, true) | SOURCE |
| [approvals.component.html:78](../frontend/src/app/features/approvals/approvals.component.html#L78) | click | choose(request, false) | SOURCE |
| [approvals.component.html:89](../frontend/src/app/features/approvals/approvals.component.html#L89) | click | reload(page - 1) | SOURCE |
| [approvals.component.html:91](../frontend/src/app/features/approvals/approvals.component.html#L91) | click | reload(page + 1) | SOURCE |
| [approvals.component.html:96](../frontend/src/app/features/approvals/approvals.component.html#L96) | dismissed | !submitting() && cancel() | SOURCE |
| [approvals.component.html:97](../frontend/src/app/features/approvals/approvals.component.html#L97) | ngSubmit | submit() | SOURCE |
| [approvals.component.html:110](../frontend/src/app/features/approvals/approvals.component.html#L110) | click | cancel() | SOURCE |
| [assessment-cycles.component.html:3](../frontend/src/app/features/assessment/assessment-cycles.component.html#L3) | click | initialize() | SOURCE |
| [assessment-cycles.component.html:10](../frontend/src/app/features/assessment/assessment-cycles.component.html#L10) | ngSubmit | create() | SOURCE |
| [assessment-cycles.component.html:39](../frontend/src/app/features/assessment/assessment-cycles.component.html#L39) | click | open(cycle) | SOURCE |
| [assessment-cycles.component.html:51](../frontend/src/app/features/assessment/assessment-cycles.component.html#L51) | click | changePage(page - 1) | SOURCE |
| [assessment-cycles.component.html:52](../frontend/src/app/features/assessment/assessment-cycles.component.html#L52) | click | changePage(page + 1) | SOURCE |
| [assessment-cycles.component.html:77](../frontend/src/app/features/assessment/assessment-cycles.component.html#L77) | click | openHistory(member) | SOURCE |
| [assessment-cycles.component.html:88](../frontend/src/app/features/assessment/assessment-cycles.component.html#L88) | click | changeMembers(memberPage - 1) | SOURCE |
| [assessment-cycles.component.html:89](../frontend/src/app/features/assessment/assessment-cycles.component.html#L89) | click | changeMembers(memberPage + 1) | SOURCE |
| [assessment-cycles.component.html:96](../frontend/src/app/features/assessment/assessment-cycles.component.html#L96) | dismissed | closeHistory() | SOURCE |
| [assessment-cycles.component.html:113](../frontend/src/app/features/assessment/assessment-cycles.component.html#L113) | ngSubmit | assess() | SOURCE |
| [assessment-cycles.component.html:130](../frontend/src/app/features/assessment/assessment-cycles.component.html#L130) | click | closeHistory() | SOURCE |
| [assessment-cycles.component.html:135](../frontend/src/app/features/assessment/assessment-cycles.component.html#L135) | click | closeHistory() | SOURCE |
| [forgot-password.component.html:22](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L22) | ngSubmit | sendCode() | SOURCE |
| [forgot-password.component.html:28](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L28) | ngSubmit | verifyCode() | SOURCE |
| [forgot-password.component.html:33](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L33) | click | resendCode() | SOURCE |
| [forgot-password.component.html:34](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L34) | click | step.set('email'); error.set(''); notice.set('') | SOURCE |
| [forgot-password.component.html:37](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L37) | ngSubmit | resetPassword() | SOURCE |
| [forgot-password.component.html:41](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L41) | click | showPassword = !showPassword | SOURCE |
| [forgot-password.component.html:51](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L51) | click | showConfirmPassword = !showConfirmPassword | SOURCE |
| [forgot-password.component.html:58](../frontend/src/app/features/auth/forgot-password/forgot-password.component.html#L58) | click | resendCode() | SOURCE |
| [login.component.html:23](../frontend/src/app/features/auth/login/login.component.html#L23) | ngSubmit | submit() | SOURCE |
| [login.component.html:29](../frontend/src/app/features/auth/login/login.component.html#L29) | click | rvPasswordVisible = !rvPasswordVisible | SOURCE |
| [competency-dashboard.component.ts:13](../frontend/src/app/features/dashboard/competency-dashboard.component.ts#L13) | click | load() | SOURCE |
| [dashboard.component.html:9](../frontend/src/app/features/dashboard/dashboard.component.html#L9) | click | refresh() | SOURCE |
| [job-recommendations.component.ts:15](../frontend/src/app/features/employee/job-recommendations.component.ts#L15) | click | load() | SOURCE |
| [projects.component.html:3](../frontend/src/app/features/employee/projects.component.html#L3) | click | edit() | SOURCE |
| [projects.component.html:4](../frontend/src/app/features/employee/projects.component.html#L4) | click | load() | SOURCE |
| [projects.component.html:12](../frontend/src/app/features/employee/projects.component.html#L12) | ngSubmit | save() | SOURCE |
| [projects.component.html:34](../frontend/src/app/features/employee/projects.component.html#L34) | click | editing.set(false) | SOURCE |
| [projects.component.html:44](../frontend/src/app/features/employee/projects.component.html#L44) | click | edit(project) | SOURCE |
| [projects.component.html:45](../frontend/src/app/features/employee/projects.component.html#L45) | click | remove(project) | SOURCE |
| [employee-evidence.component.ts:15](../frontend/src/app/features/evidence/employee-evidence.component.ts#L15) | click | load() | SOURCE |
| [evidence.component.ts:19](../frontend/src/app/features/evidence/evidence.component.ts#L19) | click | load() | SOURCE |
| [evidence.component.ts:23](../frontend/src/app/features/evidence/evidence.component.ts#L23) | ngSubmit | upload(form) | SOURCE |
| [evidence.component.ts:76](../frontend/src/app/features/evidence/evidence.component.ts#L76) | click | link(file.id) | SOURCE |
| [evidence.component.ts:79](../frontend/src/app/features/evidence/evidence.component.ts#L79) | click | download(file) | SOURCE |
| [hr-employees.component.html:11](../frontend/src/app/features/hr/hr-employees.component.html#L11) | click | loadOptions() | SOURCE |
| [hr-employees.component.html:14](../frontend/src/app/features/hr/hr-employees.component.html#L14) | ngSubmit | search() | SOURCE |
| [hr-employees.component.html:45](../frontend/src/app/features/hr/hr-employees.component.html#L45) | click | reset() | SOURCE |
| [hr-employees.component.html:48](../frontend/src/app/features/hr/hr-employees.component.html#L48) | click | load(page) | SOURCE |
| [hr-employees.component.html:62](../frontend/src/app/features/hr/hr-employees.component.html#L62) | click | open(employee.id) | SOURCE |
| [hr-employees.component.html:79](../frontend/src/app/features/hr/hr-employees.component.html#L79) | click | load(page - 1) | SOURCE |
| [hr-employees.component.html:81](../frontend/src/app/features/hr/hr-employees.component.html#L81) | click | load(page + 1) | SOURCE |
| [hr-employees.component.html:90](../frontend/src/app/features/hr/hr-employees.component.html#L90) | click | selected.set(null) | SOURCE |
| [hr-employees.component.html:118](../frontend/src/app/features/hr/hr-employees.component.html#L118) | click | certificate(file) | SOURCE |
| [hr-employees.component.html:142](../frontend/src/app/features/hr/hr-employees.component.html#L142) | click | roadmap(target.id) | SOURCE |
| [hr-reports.component.html:13](../frontend/src/app/features/hr/hr-reports.component.html#L13) | click | loadOptions() | SOURCE |
| [hr-reports.component.html:16](../frontend/src/app/features/hr/hr-reports.component.html#L16) | ngSubmit | load() | SOURCE |
| [hr-reports.component.html:27](../frontend/src/app/features/hr/hr-reports.component.html#L27) | click | export() | SOURCE |
| [manager-report.component.html:9](../frontend/src/app/features/manager/manager-report.component.html#L9) | click | load() | SOURCE |
| [manager-report.component.html:15](../frontend/src/app/features/manager/manager-report.component.html#L15) | click | loadOptions() | SOURCE |
| [manager-report.component.html:17](../frontend/src/app/features/manager/manager-report.component.html#L17) | ngSubmit | load() | SOURCE |
| [manager-report.component.html:27](../frontend/src/app/features/manager/manager-report.component.html#L27) | click | download() | SOURCE |
| [manager-report.component.html:41](../frontend/src/app/features/manager/manager-report.component.html#L41) | click | load() | SOURCE |
| [my-skills.component.html:8](../frontend/src/app/features/my-skills/my-skills.component.html#L8) | click | reload() | SOURCE |
| [my-skills.component.html:37](../frontend/src/app/features/my-skills/my-skills.component.html#L37) | ngSubmit | submit() | SOURCE |
| [my-skills.component.html:67](../frontend/src/app/features/my-skills/my-skills.component.html#L67) | click | historyId = 0 | SOURCE |
| [my-skills.component.html:108](../frontend/src/app/features/my-skills/my-skills.component.html#L108) | click | editRejected(request) | SOURCE |
| [my-skills.component.html:111](../frontend/src/app/features/my-skills/my-skills.component.html#L111) | click | resubmit(request.id) | SOURCE |
| [people-search.component.html:7](../frontend/src/app/features/people-search/people-search.component.html#L7) | ngSubmit | search() | SOURCE |
| [people-search.component.html:42](../frontend/src/app/features/people-search/people-search.component.html#L42) | click | apply(item) | SOURCE |
| [people-search.component.html:44](../frontend/src/app/features/people-search/people-search.component.html#L44) | click | remove(item.id) | SOURCE |
| [people-search.component.html:50](../frontend/src/app/features/people-search/people-search.component.html#L50) | click | changeSavedPage(savedPage - 1) | SOURCE |
| [people-search.component.html:51](../frontend/src/app/features/people-search/people-search.component.html#L51) | click | changeSavedPage(savedPage + 1) | SOURCE |
| [people-search.component.html:59](../frontend/src/app/features/people-search/people-search.component.html#L59) | ngSubmit | save() | SOURCE |
| [people-search.component.html:62](../frontend/src/app/features/people-search/people-search.component.html#L62) | click | export() | SOURCE |
| [people-search.component.html:80](../frontend/src/app/features/people-search/people-search.component.html#L80) | click | open(page.page - 1) | SOURCE |
| [people-search.component.html:81](../frontend/src/app/features/people-search/people-search.component.html#L81) | click | open(page.page + 1) | SOURCE |
| [course-catalog.component.ts:18](../frontend/src/app/features/positions/course-catalog.component.ts#L18) | ngSubmit | assign() | SOURCE |
| [course-catalog.component.ts:42](../frontend/src/app/features/positions/course-catalog.component.ts#L42) | click | draft = { ...course } | SOURCE |
| [course-catalog.component.ts:47](../frontend/src/app/features/positions/course-catalog.component.ts#L47) | ngSubmit | save() | SOURCE |
| [course-catalog.component.ts:59](../frontend/src/app/features/positions/course-catalog.component.ts#L59) | click | clear() | SOURCE |
| [positions.component.html:10](../frontend/src/app/features/positions/positions.component.html#L10) | click | matrixView.set(!matrixView()) | SOURCE |
| [positions.component.html:32](../frontend/src/app/features/positions/positions.component.html#L32) | ngSubmit | save() | SOURCE |
| [positions.component.html:50](../frontend/src/app/features/positions/positions.component.html#L50) | click | draft.skills.splice(i, 1) | SOURCE |
| [positions.component.html:56](../frontend/src/app/features/positions/positions.component.html#L56) | click | draft.skills.push({skillId: null, level: 1}) | SOURCE |
| [avatar-editor.component.ts:30](../frontend/src/app/features/profile/avatar-editor.component.ts#L30) | change | select($event) | SOURCE |
| [avatar-editor.component.ts:33](../frontend/src/app/features/profile/avatar-editor.component.ts#L33) | click | save() | SOURCE |
| [avatar-editor.component.ts:34](../frontend/src/app/features/profile/avatar-editor.component.ts#L34) | click | cancel() | SOURCE |
| [avatar-editor.component.ts:36](../frontend/src/app/features/profile/avatar-editor.component.ts#L36) | click | remove() | SOURCE |
| [profile.component.html:4](../frontend/src/app/features/profile/profile.component.html#L4) | click | load() | SOURCE |
| [profile.component.html:15](../frontend/src/app/features/profile/profile.component.html#L15) | click | beginEdit() | SOURCE |
| [profile.component.html:38](../frontend/src/app/features/profile/profile.component.html#L38) | ngSubmit | save() | SOURCE |
| [profile.component.html:51](../frontend/src/app/features/profile/profile.component.html#L51) | click | cancelEdit() | SOURCE |
| [profile.component.html:76](../frontend/src/app/features/profile/profile.component.html#L76) | click | loadEmployee() | SOURCE |
| [roadmap.component.html:16](../frontend/src/app/features/roadmap/roadmap.component.html#L16) | click | create() | SOURCE |
| [roadmap.component.html:34](../frontend/src/app/features/roadmap/roadmap.component.html#L34) | click | open(current.target.id) | SOURCE |
| [roadmap.component.html:57](../frontend/src/app/features/roadmap/roadmap.component.html#L57) | click | save(step) | SOURCE |
| [matrix-page.component.html:4](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L4) | click | export() | SOURCE |
| [matrix-page.component.html:9](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L9) | ngSubmit | apply() | SOURCE |
| [matrix-page.component.html:39](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L39) | click | reset() | SOURCE |
| [matrix-page.component.html:53](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L53) | click | holders(null) | SOURCE |
| [matrix-page.component.html:101](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L101) | click | change(page, skillPage, !mode) | SOURCE |
| [matrix-page.component.html:125](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L125) | click | change(page - 1, skillPage) | SOURCE |
| [matrix-page.component.html:128](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L128) | click | change(page + 1, skillPage) | SOURCE |
| [matrix-page.component.html:152](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L152) | change | selectSkill(col.id, $any($event.target).checked) | SOURCE |
| [matrix-page.component.html:158](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L158) | click | holders(col.id) | SOURCE |
| [matrix-page.component.html:179](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L179) | click | apply() | SOURCE |
| [matrix-page.component.html:180](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L180) | click | draft.skillIds = []; apply() | SOURCE |
| [matrix-page.component.html:182](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L182) | click | change(page, skillPage - 1) | SOURCE |
| [matrix-page.component.html:185](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L185) | click | change(page, skillPage + 1) | SOURCE |
| [matrix-page.component.html:196](../frontend/src/app/features/skill-matrix/matrix-page.component.html#L196) | click | holders(col.id, true) | SOURCE |
| [skill-form.component.html:2](../frontend/src/app/features/skills/skill-form/skill-form.component.html#L2) | dismissed | !isSaving && cancelled.emit() | SOURCE |
| [skill-form.component.html:3](../frontend/src/app/features/skills/skill-form/skill-form.component.html#L3) | click | cancelled.emit() | SOURCE |
| [skill-form.component.html:4](../frontend/src/app/features/skills/skill-form/skill-form.component.html#L4) | ngSubmit | submit(skillForm) | SOURCE |
| [skill-form.component.html:10](../frontend/src/app/features/skills/skill-form/skill-form.component.html#L10) | click | cancelled.emit() | SOURCE |
| [skill-taxonomy.component.ts:17](../frontend/src/app/features/skills/skill-taxonomy.component.ts#L17) | click | load() | SOURCE |
| [skill-taxonomy.component.ts:22](../frontend/src/app/features/skills/skill-taxonomy.component.ts#L22) | ngSubmit | save(row) | SOURCE |
| [skills-page.component.html:8](../frontend/src/app/features/skills/skills-page.component.html#L8) | click | openCreate() | SOURCE |
| [skills-page.component.html:13](../frontend/src/app/features/skills/skills-page.component.html#L13) | click | selectCategory('ALL') | SOURCE |
| [skills-page.component.html:13](../frontend/src/app/features/skills/skills-page.component.html#L13) | click | selectCategory('TECHNICAL') | SOURCE |
| [skills-page.component.html:13](../frontend/src/app/features/skills/skills-page.component.html#L13) | click | selectCategory('SOFT') | SOURCE |
| [skills-page.component.html:15](../frontend/src/app/features/skills/skills-page.component.html#L15) | click | noticeMessage.set('') | SOURCE |
| [skills-page.component.html:25](../frontend/src/app/features/skills/skills-page.component.html#L25) | click | openEdit(skill) | SOURCE |
| [skills-page.component.html:25](../frontend/src/app/features/skills/skills-page.component.html#L25) | click | askDelete(skill) | SOURCE |
| [skills-page.component.html:42](../frontend/src/app/features/skills/skills-page.component.html#L42) | dismissed | !isSaving() && cancelDelete() | SOURCE |
| [skills-page.component.html:45](../frontend/src/app/features/skills/skills-page.component.html#L45) | click | cancelDelete() | SOURCE |
| [skills-page.component.html:45](../frontend/src/app/features/skills/skills-page.component.html#L45) | click | deleteSkill() | SOURCE |
| [project-editor.component.ts:13](../frontend/src/app/features/staffing/project-editor.component.ts#L13) | dismissed | !busy() && dismissed.emit() | SOURCE |
| [project-editor.component.ts:16](../frontend/src/app/features/staffing/project-editor.component.ts#L16) | ngSubmit | save() | SOURCE |
| [project-editor.component.ts:49](../frontend/src/app/features/staffing/project-editor.component.ts#L49) | click | dismissed.emit() | SOURCE |
| [role-editor.component.ts:14](../frontend/src/app/features/staffing/role-editor.component.ts#L14) | dismissed | !busy() && dismissed.emit() | SOURCE |
| [role-editor.component.ts:18](../frontend/src/app/features/staffing/role-editor.component.ts#L18) | ngSubmit | save() | SOURCE |
| [role-editor.component.ts:74](../frontend/src/app/features/staffing/role-editor.component.ts#L74) | click | draft.requirements.splice(index, 1) | SOURCE |
| [role-editor.component.ts:78](../frontend/src/app/features/staffing/role-editor.component.ts#L78) | click | draft.requirements.push({skillId: null, minimumLevel: 1, weight: 1, type: 'PREFERRED'}) | SOURCE |
| [role-editor.component.ts:89](../frontend/src/app/features/staffing/role-editor.component.ts#L89) | click | dismissed.emit() | SOURCE |
| [staffing-assignments.component.ts:28](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L28) | ngSubmit | applyFilters() | SOURCE |
| [staffing-assignments.component.ts:34](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L34) | click | clearEmployee() | SOURCE |
| [staffing-assignments.component.ts:35](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L35) | click | resetFilters() | SOURCE |
| [staffing-assignments.component.ts:41](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L41) | click | loadFilterOptions() | SOURCE |
| [staffing-assignments.component.ts:106](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L106) | click | clearFocus() | SOURCE |
| [staffing-assignments.component.ts:111](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L111) | click | load(0) | SOURCE |
| [staffing-assignments.component.ts:134](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L134) | click | edit(entry, 'edit') | SOURCE |
| [staffing-assignments.component.ts:136](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L136) | click | edit(entry, 'complete') | SOURCE |
| [staffing-assignments.component.ts:137](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L137) | click | cancel(entry) | SOURCE |
| [staffing-assignments.component.ts:143](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L143) | change | load($event) | SOURCE |
| [staffing-assignments.component.ts:147](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L147) | dismissed | !saving() && editing.set(null) | SOURCE |
| [staffing-assignments.component.ts:154](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L154) | ngSubmit | save(record) | SOURCE |
| [staffing-assignments.component.ts:176](../frontend/src/app/features/staffing/staffing-assignments.component.ts#L176) | click | editing.set(null) | SOURCE |
| [staffing-candidates.component.html:2](../frontend/src/app/features/staffing/staffing-candidates.component.html#L2) | ngSubmit | apply() | SOURCE |
| [staffing-candidates.component.html:39](../frontend/src/app/features/staffing/staffing-candidates.component.html#L39) | selectedChange | addComparison($event) | SOURCE |
| [staffing-candidates.component.html:42](../frontend/src/app/features/staffing/staffing-candidates.component.html#L42) | click | removeComparison(person.id) | SOURCE |
| [staffing-candidates.component.html:46](../frontend/src/app/features/staffing/staffing-candidates.component.html#L46) | click | compare() | SOURCE |
| [staffing-candidates.component.html:58](../frontend/src/app/features/staffing/staffing-candidates.component.html#L58) | click | load(0) | SOURCE |
| [staffing-candidates.component.html:136](../frontend/src/app/features/staffing/staffing-candidates.component.html#L136) | click | toggleComparison(candidate) | SOURCE |
| [staffing-candidates.component.html:139](../frontend/src/app/features/staffing/staffing-candidates.component.html#L139) | click | shortlist(candidate) | SOURCE |
| [staffing-candidates.component.html:146](../frontend/src/app/features/staffing/staffing-candidates.component.html#L146) | click | openAssignment(candidate) | SOURCE |
| [staffing-candidates.component.html:149](../frontend/src/app/features/staffing/staffing-candidates.component.html#L149) | click | propose(candidate) | SOURCE |
| [staffing-candidates.component.html:156](../frontend/src/app/features/staffing/staffing-candidates.component.html#L156) | change | load($event) | SOURCE |
| [staffing-candidates.component.html:162](../frontend/src/app/features/staffing/staffing-candidates.component.html#L162) | dismissed | closeComparison() | SOURCE |
| [staffing-candidates.component.html:183](../frontend/src/app/features/staffing/staffing-candidates.component.html#L183) | click | closeComparison() | SOURCE |
| [staffing-candidates.component.html:189](../frontend/src/app/features/staffing/staffing-candidates.component.html#L189) | dismissed | !saving() && assigning.set(null) | SOURCE |
| [staffing-candidates.component.html:198](../frontend/src/app/features/staffing/staffing-candidates.component.html#L198) | ngSubmit | assign(candidate) | SOURCE |
| [staffing-candidates.component.html:214](../frontend/src/app/features/staffing/staffing-candidates.component.html#L214) | click | assigning.set(null) | SOURCE |
| [staffing-dashboard.component.ts:22](../frontend/src/app/features/staffing/staffing-dashboard.component.ts#L22) | click | load() | SOURCE |
| [staffing-project-detail.component.html:5](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L5) | click | load() | SOURCE |
| [staffing-project-detail.component.html:17](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L17) | click | editingProject.set(true) | SOURCE |
| [staffing-project-detail.component.html:21](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L21) | click | requestStatus('OPEN') | SOURCE |
| [staffing-project-detail.component.html:25](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L25) | click | requestStatus('IN_PROGRESS') | SOURCE |
| [staffing-project-detail.component.html:29](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L29) | click | requestStatus('COMPLETED') | SOURCE |
| [staffing-project-detail.component.html:32](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L32) | click | requestStatus('CANCELLED') | SOURCE |
| [staffing-project-detail.component.html:40](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L40) | click | show(item.id) | SOURCE |
| [staffing-project-detail.component.html:63](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L63) | click | show('roles') | SOURCE |
| [staffing-project-detail.component.html:72](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L72) | click | editingRole.set(true) | SOURCE |
| [staffing-project-detail.component.html:101](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L101) | click | show('candidates', item.role.id) | SOURCE |
| [staffing-project-detail.component.html:104](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L104) | click | editingRole.set(item) | SOURCE |
| [staffing-project-detail.component.html:132](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L132) | click | loadHistory(0) | SOURCE |
| [staffing-project-detail.component.html:166](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L166) | change | loadHistory($event) | SOURCE |
| [staffing-project-detail.component.html:172](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L172) | dismissed | editingProject.set(false) | SOURCE |
| [staffing-project-detail.component.html:177](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L177) | dismissed | editingRole.set(null) | SOURCE |
| [staffing-project-detail.component.html:181](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L181) | dismissed | !saving() && completing.set(false) | SOURCE |
| [staffing-project-detail.component.html:185](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L185) | ngSubmit | changeStatus('COMPLETED') | SOURCE |
| [staffing-project-detail.component.html:193](../frontend/src/app/features/staffing/staffing-project-detail.component.html#L193) | click | completing.set(false) | SOURCE |
| [staffing-projects.component.ts:20](../frontend/src/app/features/staffing/staffing-projects.component.ts#L20) | click | editing.set(true) | SOURCE |
| [staffing-projects.component.ts:25](../frontend/src/app/features/staffing/staffing-projects.component.ts#L25) | ngSubmit | apply() | SOURCE |
| [staffing-projects.component.ts:39](../frontend/src/app/features/staffing/staffing-projects.component.ts#L39) | click | apply() | SOURCE |
| [staffing-projects.component.ts:56](../frontend/src/app/features/staffing/staffing-projects.component.ts#L56) | change | load($event) | SOURCE |
| [staffing-projects.component.ts:59](../frontend/src/app/features/staffing/staffing-projects.component.ts#L59) | dismissed | editing.set(false) | SOURCE |
| [staffing-proposals.component.html:5](../frontend/src/app/features/staffing/staffing-proposals.component.html#L5) | ngSubmit | apply() | SOURCE |
| [staffing-proposals.component.html:17](../frontend/src/app/features/staffing/staffing-proposals.component.html#L17) | click | search = ''; status = ''; apply() | SOURCE |
| [staffing-proposals.component.html:23](../frontend/src/app/features/staffing/staffing-proposals.component.html#L23) | click | clearFocus() | SOURCE |
| [staffing-proposals.component.html:30](../frontend/src/app/features/staffing/staffing-proposals.component.html#L30) | click | load(0) | SOURCE |
| [staffing-proposals.component.html:54](../frontend/src/app/features/staffing/staffing-proposals.component.html#L54) | click | open(item, 'history') | SOURCE |
| [staffing-proposals.component.html:57](../frontend/src/app/features/staffing/staffing-proposals.component.html#L57) | click | review(item) | SOURCE |
| [staffing-proposals.component.html:59](../frontend/src/app/features/staffing/staffing-proposals.component.html#L59) | click | shortlist(item) | SOURCE |
| [staffing-proposals.component.html:62](../frontend/src/app/features/staffing/staffing-proposals.component.html#L62) | click | open(item, 'reject') | SOURCE |
| [staffing-proposals.component.html:63](../frontend/src/app/features/staffing/staffing-proposals.component.html#L63) | click | open(item, 'assign') | SOURCE |
| [staffing-proposals.component.html:69](../frontend/src/app/features/staffing/staffing-proposals.component.html#L69) | change | load($event) | SOURCE |
| [staffing-proposals.component.html:73](../frontend/src/app/features/staffing/staffing-proposals.component.html#L73) | dismissed | !saving() && editing.set(null) | SOURCE |
| [staffing-proposals.component.html:85](../frontend/src/app/features/staffing/staffing-proposals.component.html#L85) | click | editing.set(null) | SOURCE |
| [staffing-proposals.component.html:87](../frontend/src/app/features/staffing/staffing-proposals.component.html#L87) | ngSubmit | submit(edit.proposal, edit.action === 'assign') | SOURCE |
| [staffing-proposals.component.html:109](../frontend/src/app/features/staffing/staffing-proposals.component.html#L109) | click | editing.set(null) | SOURCE |
| [department-management.component.html:4](../frontend/src/app/features/users/department-management.component.html#L4) | click | openCreate() | SOURCE |
| [department-management.component.html:10](../frontend/src/app/features/users/department-management.component.html#L10) | ngSubmit | createForm.valid && create() | SOURCE |
| [department-management.component.html:23](../frontend/src/app/features/users/department-management.component.html#L23) | click | creating.set(false) | SOURCE |
| [department-management.component.html:28](../frontend/src/app/features/users/department-management.component.html#L28) | ngSubmit | search() | SOURCE |
| [department-management.component.html:46](../frontend/src/app/features/users/department-management.component.html#L46) | click | load() | SOURCE |
| [department-management.component.html:58](../frontend/src/app/features/users/department-management.component.html#L58) | click | open(department.id) | SOURCE |
| [department-management.component.html:71](../frontend/src/app/features/users/department-management.component.html#L71) | click | detail.set(null) | SOURCE |
| [department-management.component.html:73](../frontend/src/app/features/users/department-management.component.html#L73) | ngSubmit | editForm.valid && update(selected.department) | SOURCE |
| [department-management.component.html:102](../frontend/src/app/features/users/department-management.component.html#L102) | ngSubmit | move(selected.department) | SOURCE |
| [department-management.component.html:104](../frontend/src/app/features/users/department-management.component.html#L104) | selectedChange | account.set($event) | SOURCE |
| [manager-assignment.component.html:7](../frontend/src/app/features/users/manager-assignment.component.html#L7) | selectedChange | select($event) | SOURCE |
| [manager-assignment.component.html:12](../frontend/src/app/features/users/manager-assignment.component.html#L12) | click | refresh() | SOURCE |
| [manager-assignment.component.html:31](../frontend/src/app/features/users/manager-assignment.component.html#L31) | ngSubmit | move(context) | SOURCE |
| [manager-assignment.component.html:36](../frontend/src/app/features/users/manager-assignment.component.html#L36) | click | loadDepartments() | SOURCE |
| [manager-assignment.component.html:51](../frontend/src/app/features/users/manager-assignment.component.html#L51) | ngSubmit | assign(context) | SOURCE |
| [user-management.component.html:4](../frontend/src/app/features/users/user-management.component.html#L4) | click | openCreate() | SOURCE |
| [user-management.component.html:18](../frontend/src/app/features/users/user-management.component.html#L18) | ngSubmit | createForm.valid && create() | SOURCE |
| [user-management.component.html:42](../frontend/src/app/features/users/user-management.component.html#L42) | click | closeForm() | SOURCE |
| [user-management.component.html:50](../frontend/src/app/features/users/user-management.component.html#L50) | ngSubmit | editForm.valid && rename(user) | SOURCE |
| [user-management.component.html:57](../frontend/src/app/features/users/user-management.component.html#L57) | ngSubmit | updateRole(user) | SOURCE |
| [user-management.component.html:66](../frontend/src/app/features/users/user-management.component.html#L66) | click | closeForm() | SOURCE |
| [user-management.component.html:70](../frontend/src/app/features/users/user-management.component.html#L70) | ngSubmit | search() | SOURCE |
| [user-management.component.html:95](../frontend/src/app/features/users/user-management.component.html#L95) | click | load(results()?.page ?? 0) | SOURCE |
| [user-management.component.html:109](../frontend/src/app/features/users/user-management.component.html#L109) | click | openEdit(user) | SOURCE |
| [user-management.component.html:110](../frontend/src/app/features/users/user-management.component.html#L110) | click | updateStatus(user) | SOURCE |
| [user-management.component.html:120](../frontend/src/app/features/users/user-management.component.html#L120) | click | load(page.page - 1) | SOURCE |
| [user-management.component.html:122](../frontend/src/app/features/users/user-management.component.html#L122) | click | load(page.page + 1) | SOURCE |
| [app-shell.component.html:3](../frontend/src/app/layout/app-shell.component.html#L3) | click | closeNavigation() | SOURCE |
| [app-shell.component.html:9](../frontend/src/app/layout/app-shell.component.html#L9) | click | closeNavigation() | SOURCE |
| [app-shell.component.html:14](../frontend/src/app/layout/app-shell.component.html#L14) | click | navigationCompact.set(!navigationCompact()) | SOURCE |
| [app-shell.component.html:22](../frontend/src/app/layout/app-shell.component.html#L22) | click | toggleGroup(group.id) | SOURCE |
| [app-shell.component.html:43](../frontend/src/app/layout/app-shell.component.html#L43) | click | openNavigation() | SOURCE |
| [app-shell.component.html:53](../frontend/src/app/layout/app-shell.component.html#L53) | click | logout() | SOURCE |
| [confirm-dialog.component.ts:39](../frontend/src/app/shared/confirm-dialog.component.ts#L39) | dismissed | service.finish(false) | SOURCE |
| [confirm-dialog.component.ts:43](../frontend/src/app/shared/confirm-dialog.component.ts#L43) | click | service.finish(false) | SOURCE |
| [confirm-dialog.component.ts:45](../frontend/src/app/shared/confirm-dialog.component.ts#L45) | click | service.finish(true) | SOURCE |
| [notification-bell.component.ts:20](../frontend/src/app/shared/notification-bell.component.ts#L20) | click | menu.open = false | SOURCE |
| [notification-bell.component.ts:24](../frontend/src/app/shared/notification-bell.component.ts#L24) | click | load() | SOURCE |
| [notification-bell.component.ts:29](../frontend/src/app/shared/notification-bell.component.ts#L29) | click | open(item) | SOURCE |
| [notification-center.component.ts:17](../frontend/src/app/shared/notification-center.component.ts#L17) | click | unread = false; load(0) | SOURCE |
| [notification-center.component.ts:18](../frontend/src/app/shared/notification-center.component.ts#L18) | click | unread = true; load(0) | SOURCE |
| [notification-center.component.ts:25](../frontend/src/app/shared/notification-center.component.ts#L25) | click | readAll() | SOURCE |
| [notification-center.component.ts:31](../frontend/src/app/shared/notification-center.component.ts#L31) | click | load(0) | SOURCE |
| [notification-center.component.ts:44](../frontend/src/app/shared/notification-center.component.ts#L44) | click | open(item) | SOURCE |
| [notification-center.component.ts:46](../frontend/src/app/shared/notification-center.component.ts#L46) | click | read(item, false) | SOURCE |
| [notification-center.component.ts:52](../frontend/src/app/shared/notification-center.component.ts#L52) | change | load($event) | SOURCE |
| [searchable-combobox.component.html:7](../frontend/src/app/shared/searchable-combobox.component.html#L7) | click | begin() | SOURCE |
| [searchable-combobox.component.html:7](../frontend/src/app/shared/searchable-combobox.component.html#L7) | keydown | key($event) | SOURCE |
| [searchable-combobox.component.html:9](../frontend/src/app/shared/searchable-combobox.component.html#L9) | click | clear() | SOURCE |
| [searchable-combobox.component.html:16](../frontend/src/app/shared/searchable-combobox.component.html#L16) | click | select(option) | SOURCE |
| [searchable-combobox.component.html:26](../frontend/src/app/shared/searchable-combobox.component.html#L26) | click | nextPage() | SOURCE |
| [searchable-combobox.component.html:28](../frontend/src/app/shared/searchable-combobox.component.html#L28) | click | nextPage() | SOURCE |
| [work-center.component.ts:62](../frontend/src/app/shared/work-center.component.ts#L62) | click | loadHealth() | SOURCE |
| [work-center.component.ts:67](../frontend/src/app/shared/work-center.component.ts#L67) | click | state = ''; load(0) | SOURCE |
| [work-center.component.ts:69](../frontend/src/app/shared/work-center.component.ts#L69) | click | state = 'ACTION'; load(0) | SOURCE |
| [work-center.component.ts:71](../frontend/src/app/shared/work-center.component.ts#L71) | click | state = 'FOLLOW_UP'; load(0) | SOURCE |
| [work-center.component.ts:80](../frontend/src/app/shared/work-center.component.ts#L80) | ngSubmit | searchOnboarding() | SOURCE |
| [work-center.component.ts:90](../frontend/src/app/shared/work-center.component.ts#L90) | click | load(0) | SOURCE |
| [work-center.component.ts:102](../frontend/src/app/shared/work-center.component.ts#L102) | change | load($event) | SOURCE |

## Cấu phần nền tảng

- 59 Angular components và 9 services.
- 13 lớp kho dữ liệu theo tên file.
- Bộ lịch gồm AssessmentReminders, NotificationPublisher và NotificationWorker. NotificationConsumers nhận hai kênh in-app và email.
- 30 migration. Định nghĩa PK/FK/index/view/trigger nằm trong từng tệp SQL.

| Tệp migration | Đối tượng khai báo |
| --- | --- |
| [db/01_init.sql](../db/01_init.sql) | skills |
| [db/02_create_app_user.sql](../db/02_create_app_user.sql) |  |
| [db/03_grant_skill_crud.sql](../db/03_grant_skill_crud.sql) |  |
| [db/04_auth_users.sql](../db/04_auth_users.sql) | user_accounts |
| [db/05_employee_skills.sql](../db/05_employee_skills.sql) | employee_skills, skill_update_requests |
| [db/06_approval_workflow.sql](../db/06_approval_workflow.sql) | employee_manager_assignments, skill_request_reviews |
| [db/07_account_status.sql](../db/07_account_status.sql) | user_accounts, account_status_audit |
| [db/08_position_framework.sql](../db/08_position_framework.sql) | job_positions, position_skill_requirements |
| [db/09_career_roadmap.sql](../db/09_career_roadmap.sql) | career_roadmaps, career_roadmap_steps, career_roadmap_history |
| [db/10_skill_evidence.sql](../db/10_skill_evidence.sql) | skill_evidence |
| [db/11_course_catalog.sql](../db/11_course_catalog.sql) | employee_current_positions, skill_courses |
| [db/12_user_profile.sql](../db/12_user_profile.sql) | user_profiles |
| [db/13_google_login_links.sql](../db/13_google_login_links.sql) | google_login_links |
| [db/14_google_email_match.sql](../db/14_google_email_match.sql) |  |
| [db/15_password_reset_otp.sql](../db/15_password_reset_otp.sql) | password_reset_requests |
| [db/16_admin_management.sql](../db/16_admin_management.sql) | departments, user_accounts, account_role_audit, department_audit, department_membership_audit, manager_employee_scope |
| [db/17_admin_activity.sql](../db/17_admin_activity.sql) | admin_account_activity, manager_assignment_audit, admin_activity_log |
| [db/18_employee_projects.sql](../db/18_employee_projects.sql) | employee_projects, employee_project_skills |
| [db/19_workflow_notifications.sql](../db/19_workflow_notifications.sql) | notification_outbox, notification_delivery_errors |
| [db/20_evidence_supplements.sql](../db/20_evidence_supplements.sql) | skill_update_requests, skill_request_reviews |
| [db/21_people_search_filters.sql](../db/21_people_search_filters.sql) | people_search_filters |
| [db/22_assessment_cycles.sql](../db/22_assessment_cycles.sql) | assessment_cycles, assessment_cycle_departments, assessment_cycle_members, assessment_cycle_reviews |
| [db/23_skill_taxonomy_descriptions.sql](../db/23_skill_taxonomy_descriptions.sql) | skill_taxonomy_descriptions, skill_taxonomy_audit |
| [db/24_project_staffing.sql](../db/24_project_staffing.sql) | staffing_projects, staffing_roles, staffing_requirements, staffing_shortlist, staffing_proposals, staffing_assignments, staffing_assignment_events, staffing_project_history |
| [db/25_staffing_proposal_workflow.sql](../db/25_staffing_proposal_workflow.sql) | staffing_proposals, staffing_proposal_events |
| [db/26_notification_channels.sql](../db/26_notification_channels.sql) | notification_outbox, notification_channel_delivery, in_app_notifications |
| [db/27_staffing_proposal_scope.sql](../db/27_staffing_proposal_scope.sql) | staffing_proposal_on_account_scope_change, staffing_proposal_on_manager_change, staffing_proposal_on_manager_removal |
| [db/28_staffing_proposal_closure_history.sql](../db/28_staffing_proposal_closure_history.sql) | staffing_proposal_on_closed |
| [db/29_advanced_matching_requirements.sql](../db/29_advanced_matching_requirements.sql) | staffing_requirements |
| [db/30_user_avatars.sql](../db/30_user_avatars.sql) | user_avatars |

## Staffing V3.3

Weighted policy, availability, so sánh, opportunity và snapshot quyết định dùng các màn hình Staffing hiện có. Xem [luồng và hướng dẫn](ADVANCED_MATCHING.md).

## Enterprise UI V3.3.1

Giữ 38 route. Có thêm 4 mapping avatar và 7 binding cho thao tác avatar, sidebar, reset và thử lại Directory. Username và skill tags là dữ liệu bổ sung trên API Directory. [Đối chiếu baseline](ENTERPRISE_UI_REDESIGN.md#đối-chiếu).

## Final Enterprise UI và Motion

Đối chiếu trước/sau giữ toàn bộ 38 màn hình, 142 mapping và 288 binding, gồm cùng route, handler, quyền và biểu thức thao tác.
