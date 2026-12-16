import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { UserRole } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';

interface Shortcut { path: string; text: string; icon: string; }
interface WorkPage {
  items: {id: number; area: string; title: string; path: string}[];
  counts: {action: number; followUp: number};
}
interface ScopedTeam { items: {id: number; name: string}[]; total: number; }

const SHORTCUTS: Record<UserRole, Shortcut[]> = {
  ADMIN: [
    {path: '/admin/users', text: 'Quản lý tài khoản', icon: 'users'},
    {path: '/admin/departments', text: 'Phòng ban', icon: 'building-2'},
    {path: '/admin/manager-assignments', text: 'Phân công Manager', icon: 'network'},
    {path: '/admin/security', text: 'Bảo mật tài khoản', icon: 'shield-check'},
    {path: '/skill-matrix', text: 'Ma trận kỹ năng', icon: 'grid-3x3'},
    {path: '/staffing/dashboard', text: 'Tổng quan Staffing', icon: 'briefcase-business'}
  ],
  HR: [
    {path: '/hr/employees', text: 'Hồ sơ nhân viên', icon: 'users'},
    {path: '/approvals', text: 'Xét duyệt kỹ năng', icon: 'clipboard-check'},
    {path: '/hr/training', text: 'Nhu cầu đào tạo', icon: 'graduation-cap'},
    {path: '/skill-matrix', text: 'Ma trận kỹ năng', icon: 'grid-3x3'},
    {path: '/positions', text: 'Khung năng lực và Skill Gap', icon: 'target'},
    {path: '/assessment-cycles', text: 'Chu kỳ đánh giá', icon: 'clipboard-list'},
    {path: '/staffing/proposals', text: 'Đề xuất nhân sự', icon: 'briefcase-business'},
    {path: '/staffing/assignments', text: 'Phân công nhân sự', icon: 'network'}
  ],
  MANAGER: [
    {path: '/approvals', text: 'Đề xuất cần đánh giá', icon: 'clipboard-check'},
    {path: '/manager/development', text: 'Phát triển đội ngũ', icon: 'trending-up'},
    {path: '/skill-matrix', text: 'Ma trận kỹ năng', icon: 'grid-3x3'},
    {path: '/assessment-cycles', text: 'Chu kỳ đánh giá', icon: 'clipboard-list'},
    {path: '/staffing/my-proposals', text: 'Đề xuất của tôi', icon: 'briefcase-business'},
    {path: '/staffing/assignments', text: 'Phân công và workload', icon: 'network'}
  ],
  EMPLOYEE: [
    {path: '/my-skills', text: 'Kỹ năng của tôi', icon: 'list-checks'},
    {path: '/positions', text: 'Xem Skill Gap', icon: 'target'},
    {path: '/job-recommendations', text: 'Vị trí phù hợp', icon: 'lightbulb'},
    {path: '/staffing/projects', text: 'Khám phá dự án', icon: 'briefcase-business'}
  ]
};

@Component({
  selector: 'sp-dashboard-hub',
  imports: [AvatarComponent, IconComponent, RouterLink],
  templateUrl: './dashboard-hub.component.html',
  styleUrl: './dashboard-hub.component.css'
})
export class DashboardHubComponent implements OnInit {
  readonly role = input.required<UserRole>();
  readonly compact = input(false);
  readonly shortcuts = computed(() => SHORTCUTS[this.role()]);
  readonly work = signal<WorkPage | null>(null);
  readonly team = signal<ScopedTeam | null>(null);
  readonly workError = signal(false);
  readonly teamError = signal(false);
  readonly router = inject(Router);
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly destroy = inject(DestroyRef);

  ngOnInit(): void {
    const token = this.auth.token();
    this.http.get<WorkPage>('/api/work-center', {params: {size: 3, state: 'ACTION'}})
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: work => { if (token === this.auth.token()) this.work.set(work); },
        error: () => this.workError.set(true)
      });
    if (this.role() === 'MANAGER') {
      this.http.get<ScopedTeam>('/api/manager/employees', {params: {size: 4}})
        .pipe(takeUntilDestroyed(this.destroy)).subscribe({
          next: team => { if (token === this.auth.token()) this.team.set(team); },
          error: () => this.teamError.set(true)
        });
    }
  }
}
