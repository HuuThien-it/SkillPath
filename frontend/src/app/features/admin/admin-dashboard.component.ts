import { DashboardHubComponent } from '../dashboard/dashboard-hub.component';
import { MetricComponent } from '../../shared/metric.component';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { DepartmentCompetenciesComponent, DepartmentCompetency } from './department-competencies.component';
import { AuditPage, auditActions } from './admin-audit.model';

interface Overview {
  accounts: { total: number; active: number; locked: number; admin: number; hr: number; manager: number; employee: number };
  departments: number;
  activeDepartments: number;
  unassignedEmployees: number;
  departmentCompetencies: DepartmentCompetency[];
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [DepartmentCompetenciesComponent, MetricComponent, DatePipe, RouterLink, DashboardHubComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['../users/user-management.component.css', './admin-reporting.css']
})
export class AdminDashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly overview = signal<Overview | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly recent = signal<AuditPage | null>(null);
  readonly recentLoading = signal(false);
  readonly recentFailed = signal(false);
  readonly actions = auditActions;
  readonly roles = [
    { label: 'ADMIN', key: 'admin' }, { label: 'HR', key: 'hr' },
    { label: 'MANAGER', key: 'manager' }, { label: 'EMPLOYEE', key: 'employee' }
  ] as const;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loadRecent();
    this.loading.set(true);
    this.failed.set(false);
    this.http.get<Overview>('/api/admin/dashboard').pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))
    ).subscribe({
      next: data => this.overview.set(data),
      error: () => this.failed.set(true)
    });
  }

  private loadRecent(): void {
    if (this.recentLoading()) return;
    this.recentLoading.set(true);
    this.recentFailed.set(false);
    this.http.get<AuditPage>('/api/admin/audit', { params: { size: 5 } }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.recentLoading.set(false))
    ).subscribe({
      next: result => this.recent.set(result),
      error: () => this.recentFailed.set(true)
    });
  }
}
