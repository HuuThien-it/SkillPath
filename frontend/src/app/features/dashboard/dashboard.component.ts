import { MetricComponent } from '../../shared/metric.component';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HrReportsComponent } from '../hr/hr-reports.component';
import { ManagerReportComponent } from '../manager/manager-report.component';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmedSkill, MySkillRequest } from '../../core/models/my-skill.model';
import { Employment, GapAnalysis } from '../employee/employee.models';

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
  imports: [RouterLink, ManagerReportComponent, HrReportsComponent, MetricComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: '../employee/employee.css'
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  readonly role = inject(AuthService).user()?.role;
  readonly overview = signal<Overview | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly levels = [1, 2, 3, 4, 5];

  constructor() { if (this.role === 'EMPLOYEE') this.refresh(); }

  refresh(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.http.get<Overview>('/api/my/dashboard').subscribe({
      next: overview => {
        this.overview.set(overview);
        this.busy.set(false);
      },
      error: () => {
        this.error.set('Không thể tải tổng quan cá nhân.');
        this.busy.set(false);
      }
    });
  }

  count(skills: ConfirmedSkill[], category: string, level: number): number {
    return skills.filter(skill => skill.category === category && skill.level === level).length;
  }
}
