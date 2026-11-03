import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { adminGuard } from './core/guards/admin.guard';
import { employeeGuard } from './core/guards/employee.guard';
import { approvalGuard } from './core/guards/approval.guard';

export const routes: Routes = [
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
        path: 'dashboard',
        title: 'Tổng quan | SkillPath',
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
        path: 'my-skills',
        title: 'Kỹ năng của tôi | SkillPath',
        canActivate: [employeeGuard],
        loadComponent: () => import('./features/my-skills/my-skills.component')
          .then(m => m.MySkillsComponent)
      },
      {
        path: 'approvals',
        title: 'Xét duyệt kỹ năng | SkillPath',
        canActivate: [approvalGuard],
        loadComponent: () => import('./features/approvals/approvals.component')
          .then(m => m.ApprovalsComponent)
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
