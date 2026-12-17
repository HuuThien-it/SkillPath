import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { adminGuard } from './core/guards/admin.guard';
import { employeeGuard } from './core/guards/employee.guard';
import { approvalGuard } from './core/guards/approval.guard';

const hrGuard = () => inject(AuthService).user()?.role === 'HR' || inject(Router).createUrlTree(['/dashboard']);

const managerGuard = () => inject(AuthService).user()?.role === 'MANAGER' || inject(Router).createUrlTree(['/dashboard']);

const staffingGuard = (...roles: string[]) => () => {
  const role = inject(AuthService).user()?.role;
  return (role && roles.includes(role)) || inject(Router).createUrlTree(['/dashboard']);
};

export const routes: Routes = [
  {
    path: 'forgot-password',
    title: 'Quên mật khẩu | SkillPath',
    loadComponent: () => import('./features/auth/forgot-password/forgot-password.component')
      .then(m => m.ForgotPasswordComponent)
  },
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'login',
    title: 'Đăng nhập | SkillPath',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login.component')
      .then(m => m.LoginComponent)
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/app-shell.component')
      .then(m => m.AppShellComponent),
    children: [
      {
        path: 'ai-copilot',
        title: 'SkillPath Copilot | SkillPath',
        canActivate: [staffingGuard('ADMIN', 'HR', 'MANAGER', 'EMPLOYEE')],
        loadComponent: () => import('./features/copilot/copilot.component').then(m => m.CopilotComponent)
      },
      {
        path: 'career-coach',
        title: 'Career Coach | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/career-coach/career-coach.component').then(m => m.CareerCoachComponent)
      },
      {
        path: 'talent-intelligence',
        title: 'Talent Intelligence | SkillPath',
        canActivate: [staffingGuard('ADMIN', 'HR', 'MANAGER')],
        loadComponent: () => import('./features/talent-intelligence/talent-intelligence.component').then(m => m.TalentIntelligenceComponent)
      },
      {
        path: 'talent-analytics',
        title: 'Phân tích nhân tài | SkillPath',
        canActivate: [staffingGuard('ADMIN', 'HR', 'MANAGER')],
        loadComponent: () => import('./features/talent-analytics/talent-analytics.component').then(m => m.TalentAnalyticsComponent)
      },
      {
        path: 'training',
        title: 'Đào tạo | SkillPath',
        canActivate: [staffingGuard('ADMIN', 'HR', 'MANAGER', 'EMPLOYEE')],
        loadComponent: () => import('./features/training/training.component').then(m => m.TrainingComponent)
      },
      {
        path: 'work-center',
        title: 'Trung tâm công việc | SkillPath',
        loadComponent: () => import('./shared/work-center.component').then(m => m.WorkCenterComponent)
      },
      {
        path: 'notifications',
        title: 'Thông báo | SkillPath',
        loadComponent: () => import('./shared/notification-center.component').then(m => m.NotificationCenterComponent)
      },
      {
        path: 'staffing/projects',
        title: 'Dự án nội bộ | SkillPath',
        canActivate: [staffingGuard('HR', 'MANAGER', 'EMPLOYEE')],
        loadComponent: () => import('./features/staffing/staffing-projects.component').then(m => m.StaffingProjectsComponent)
      },
      {
        path: 'staffing/projects/:id',
        title: 'Chi tiết dự án nội bộ | SkillPath',
        canActivate: [staffingGuard('HR', 'MANAGER', 'EMPLOYEE')],
        loadComponent: () => import('./features/staffing/staffing-project-detail.component').then(m => m.StaffingProjectDetailComponent)
      },
      {
        path: 'staffing/dashboard',
        title: 'Tổng quan phân bổ nhân sự | SkillPath',
        canActivate: [staffingGuard('ADMIN', 'HR')],
        loadComponent: () => import('./features/staffing/staffing-dashboard.component').then(m => m.StaffingDashboardComponent)
      },
      {
        path: 'staffing/proposals',
        title: 'Đề xuất nhân sự | SkillPath',
        canActivate: [staffingGuard('HR')],
        loadComponent: () => import('./features/staffing/staffing-proposals.component').then(m => m.StaffingProposalsComponent)
      },
      {
        path: 'staffing/my-proposals',
        title: 'Đề xuất của tôi | SkillPath',
        canActivate: [staffingGuard('MANAGER')],
        loadComponent: () => import('./features/staffing/staffing-proposals.component').then(m => m.StaffingProposalsComponent)
      },
      {
        path: 'staffing/assignments',
        title: 'Phân công nhân sự | SkillPath',
        canActivate: [staffingGuard('HR', 'MANAGER')],
        loadComponent: () => import('./features/staffing/staffing-assignments.component').then(m => m.StaffingAssignmentsComponent)
      },
      {
        path: 'staffing/me',
        title: 'Phân công của tôi | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/staffing/staffing-assignments.component').then(m => m.StaffingAssignmentsComponent)
      },
      {
        path: 'manager/employees',
        title: 'Quản lý nhân viên | SkillPath',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/hr/hr-employees.component').then(m => m.HrEmployeesComponent)
      },
      {
        path: 'manager/employees/:id',
        title: 'Hồ sơ nhân viên | SkillPath',
        canActivate: [managerGuard],
        loadComponent: () => import('./features/hr/hr-employees.component').then(m => m.HrEmployeesComponent)
      },
      {
        path: 'manager/development',
        title: 'Phát triển năng lực | SkillPath',
        canActivate: [managerGuard],
        data: {mode: 'development'},
        loadComponent: () => import('./features/manager/manager-report.component').then(m => m.ManagerReportComponent)
      },
      {
        path: 'manager/reports',
        title: 'Báo cáo năng lực nhân viên | SkillPath',
        canActivate: [managerGuard],
        data: {mode: 'report'},
        loadComponent: () => import('./features/manager/manager-report.component').then(m => m.ManagerReportComponent)
      },
      {
        path: 'hr/employees',
        title: 'Hồ sơ nhân viên | SkillPath',
        canActivate: [hrGuard],
        loadComponent: () => import('./features/hr/hr-employees.component').then(m => m.HrEmployeesComponent)
      },
      {
        path: 'hr/employees/:id',
        title: 'Hồ sơ nhân viên | SkillPath',
        canActivate: [hrGuard],
        loadComponent: () => import('./features/hr/hr-employees.component').then(m => m.HrEmployeesComponent)
      },
      {
        path: 'hr/training',
        title: 'Nhu cầu đào tạo | SkillPath',
        canActivate: [hrGuard],
        loadComponent: () => import('./features/hr/hr-training.component').then(m => m.HrTrainingComponent)
      },
      {
        path: 'profile',
        title: 'Hồ sơ cá nhân | SkillPath',
        loadComponent: () => import('./features/profile/profile.component')
          .then(m => m.ProfileComponent)
      },
      {
        path: 'roadmap',
        title: 'Lộ trình phát triển | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/roadmap/roadmap.component').then(m => m.RoadmapComponent)
      },
      {
        path: 'positions',
        title: 'Khung năng lực và Skill Gap | SkillPath',
        canActivate: [() => {
          const role = inject(AuthService).user()?.role;
          return role === 'HR' || role === 'EMPLOYEE' || inject(Router).createUrlTree(['/dashboard']);
        }],
        loadComponent: () => import('./features/positions/positions.component').then(m => m.PositionsComponent)
      },
      {
        path: 'dashboard',
        title: 'Tổng quan | SkillPath',
        canActivate: [() => !inject(AuthService).isAdmin() || inject(Router).createUrlTree(['/admin/dashboard'])],
        loadComponent: () => import('./features/dashboard/dashboard.component')
          .then(m => m.DashboardComponent)
      },
      {
        path: 'skills',
        title: 'Danh mục kỹ năng | SkillPath',
        loadComponent: () => import('./features/skills/skills-page.component')
          .then(m => m.SkillsPageComponent)
      },
      {
        path: 'evidence',
        title: 'Chứng chỉ và minh chứng | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/evidence/employee-evidence.component').then(m => m.EmployeeEvidenceComponent)
      },
      {
        path: 'projects',
        title: 'Lịch sử dự án | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/employee/projects.component').then(m => m.ProjectsComponent)
      },
      {
        path: 'job-recommendations',
        title: 'Gợi ý vị trí công việc | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/employee/job-recommendations.component').then(m => m.JobRecommendationsComponent)
      },
      {
        path: 'my-skills',
        title: 'Kỹ năng của tôi | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/my-skills/my-skills.component')
          .then(m => m.MySkillsComponent)
      },
      {
        path: 'skill-matrix',
        title: 'Ma trận kỹ năng | SkillPath',
        canActivate: [() => {
          const role = inject(AuthService).user()?.role;
          return role === 'ADMIN' || role === 'HR' || role === 'MANAGER'
            || inject(Router).createUrlTree(['/positions'], {queryParams: {view: 'matrix'}});
        }],
        loadComponent: () => import('./features/skill-matrix/matrix-page.component').then(m => m.MatrixPageComponent)
      },
      {
        path: 'people-search',
        title: 'Tìm kiếm nhân sự | SkillPath',
        canActivate: [approvalGuard],
        loadComponent: () => import('./features/people-search/people-search.component').then(m => m.PeopleSearchComponent)
      },
      {
        path: 'assessment-cycles/mine',
        title: 'Chu kỳ đánh giá của tôi | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/assessment/my-assessment-cycles.component').then(m => m.MyAssessmentCyclesComponent)
      },
      {
        path: 'assessment-cycles',
        title: 'Chu kỳ đánh giá | SkillPath',
        canActivate: [approvalGuard],
        loadComponent: () => import('./features/assessment/assessment-cycles.component').then(m => m.AssessmentCyclesComponent)
      },
      {
        path: 'approvals',
        title: 'Xét duyệt kỹ năng | SkillPath',
        canActivate: [approvalGuard],
        loadComponent: () => import('./features/approvals/approvals.component')
          .then(m => m.ApprovalsComponent)
      },
      {
        path: 'admin/dashboard',
        title: 'Tổng quan quản trị | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin-dashboard.component').then(m => m.AdminDashboardComponent)
      },
      {
        path: 'admin/audit',
        title: 'Nhật ký hoạt động | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin-audit.component').then(m => m.AdminAuditComponent)
      },
      {
        path: 'admin/security',
        title: 'Bảo mật tài khoản | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin-security.component').then(m => m.AdminSecurityComponent)
      },
      {
        path: 'admin/departments',
        title: 'Quản lý phòng ban | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/users/department-management.component')
          .then(m => m.DepartmentManagementComponent)
      },
      {
        path: 'admin/manager-assignments',
        title: 'Phân công Manager | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/users/manager-assignment.component')
          .then(m => m.ManagerAssignmentComponent)
      },
      {
        path: 'admin/users',
        title: 'Quản lý tài khoản | SkillPath',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/users/user-management.component')
          .then(m => m.UserManagementComponent)
      }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
