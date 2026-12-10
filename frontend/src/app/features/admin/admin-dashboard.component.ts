import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { DepartmentCompetenciesComponent, DepartmentCompetency } from './department-competencies.component';

interface Overview {
  accounts: { total: number; active: number; locked: number; admin: number; hr: number; manager: number; employee: number };
  departments: number;
  activeDepartments: number;
  unassignedEmployees: number;
  departmentCompetencies: DepartmentCompetency[];
}

@Component({
  selector: 'app-admin-dashboard',
  imports: [DepartmentCompetenciesComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['../users/user-management.component.css', './admin-reporting.css']
})
export class AdminDashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly overview = signal<Overview | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly roles = [
    { label: 'ADMIN', key: 'admin' }, { label: 'HR', key: 'hr' },
    { label: 'MANAGER', key: 'manager' }, { label: 'EMPLOYEE', key: 'employee' }
  ] as const;

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.http.get<Overview>('/api/admin/dashboard').pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))
    ).subscribe({
      next: data => this.overview.set(data),
      error: () => this.failed.set(true)
    });
  }
}
