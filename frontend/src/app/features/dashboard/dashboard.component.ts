import { MetricComponent } from '../../shared/metric.component';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { NotificationItem, NotificationsService } from '../../shared/notifications.service';
import { DashboardHubComponent } from './dashboard-hub.component';
import { HrReportsComponent } from '../hr/hr-reports.component';
import { ManagerReportComponent } from '../manager/manager-report.component';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmedSkill, MySkillRequest } from '../../core/models/my-skill.model';
import { Employment, GapAnalysis } from '../employee/employee.models';

interface Course { stepId: number; courseId: number; title: string; skill: string; targetLevel: number; resourceUrl: string | null; }
interface InternalProject { id: number; name: string; }
interface AssignmentSummary { id: number; projectName: string; roleName: string; }

interface Overview {
  employee: Employment;
  skills: ConfirmedSkill[];
  pendingManager: number;
  pendingHr: number;
  evidenceRequested?: number;
  rejected: MySkillRequest[];
  evidenceCount: number;
  currentGap: GapAnalysis | null;
  development: {
    target: {id: number; positionId: number; positionName: string};
    progress: number;
    gap: GapAnalysis | null;
  }[];
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, ManagerReportComponent, HrReportsComponent, MetricComponent, AvatarComponent, IconComponent, DashboardHubComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['../employee/employee.css', './dashboard-enterprise.css']
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private readonly notificationsApi = inject(NotificationsService);
  readonly user = inject(AuthService).user;
  readonly role = this.user()?.role;
  readonly courses = signal<Course[] | null>(null);
  readonly projects = signal<InternalProject[] | null>(null);
  readonly assignments = signal<AssignmentSummary[] | null>(null);
  readonly notifications = signal<NotificationItem[] | null>(null);
  readonly overview = signal<Overview | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly levels = [1, 2, 3, 4, 5];

  constructor() { if (this.role === 'EMPLOYEE') this.refresh(); }

  refresh(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.refreshActivities();
    this.http.get<Overview>('/api/my/dashboard').pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: overview => {
        this.overview.set(overview);
        this.loadCourses(overview);
        this.busy.set(false);
      },
      error: () => {
        this.error.set('Không thể tải tổng quan cá nhân.');
        this.busy.set(false);
      }
    });
  }

  private refreshActivities(): void {
    const page = {size: 3};
    this.http.get<{items: InternalProject[]}>('/api/staffing/projects', {params: {...page, status: 'OPEN'}})
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({next: result => this.projects.set(result.items), error: () => this.projects.set(null)});
    this.http.get<{items: AssignmentSummary[]}>('/api/staffing/me', {params: {...page, status: 'ACTIVE'}})
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({next: result => this.assignments.set(result.items), error: () => this.assignments.set(null)});
    this.notificationsApi.list(0, 3).pipe(takeUntilDestroyed(this.destroy))
      .subscribe({next: result => this.notifications.set(result.items), error: () => this.notifications.set(null)});
  }

  private loadCourses(overview: Overview): void {
    const position = overview.development.find(item => item.gap?.position.active)?.gap?.position
      ?? overview.currentGap?.position;
    if (!position?.active) { this.courses.set([]); return; }
    this.http.get<Course[]>(`/api/positions/${position.id}/gap/courses`).pipe(takeUntilDestroyed(this.destroy))
      .subscribe({next: results => this.courses.set(results.slice(0, 4)), error: () => this.courses.set(null)});
  }

  count(skills: ConfirmedSkill[], category: string, level: number): number {
    return skills.filter(skill => skill.category === category && skill.level === level).length;
  }
}
