import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { ManagerAssignment } from '../../core/models/approval.model';
import { ApprovalService } from '../../core/services/approval.service';
import { AdminApi, AdminUser, Department, adminError } from './admin-api.service';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-manager-assignment',
  imports: [FormsModule, DatePipe, IconComponent, RouterLink],
  templateUrl: './manager-assignment.component.html',
  styleUrl: './user-management.component.css'
})
export class ManagerAssignmentComponent implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly approvals = inject(ApprovalService);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly query = signal('');
  readonly employeeId = signal<number | null>(null);
  readonly managerId = signal<number | null>(null);
  private readonly users = signal<AdminUser[]>([]);
  private readonly departments = signal<Department[]>([]);
  private readonly assignments = signal<ManagerAssignment[]>([]);

  readonly employees = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('vi');
    return this.users().filter(user => user.role === 'EMPLOYEE' && user.active &&
      (user.username.toLocaleLowerCase('vi').includes(query) || user.fullName.toLocaleLowerCase('vi').includes(query)));
  });

  readonly employee = computed(() => this.employees().find(user => user.id === this.employeeId()));
  readonly managers = computed(() => {
    const employee = this.employee();
    return employee ? this.users().filter(user => user.role === 'MANAGER' &&
      user.active && user.departmentId === employee.departmentId) : [];
  });
  readonly assignment = computed(() => this.assignments().find(item => item.employeeId === this.employeeId()));
  readonly assignmentActive = computed(() => this.managers().some(manager => manager.id === this.assignment()?.managerId));

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      users: this.api.users(),
      departments: this.api.departments(),
      assignments: this.approvals.getAssignments()
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: data => {
        this.users.set(data.users);
        this.departments.set(data.departments);
        this.assignments.set(data.assignments);
        this.selectEmployee(this.employee()?.id ?? null);
      },
      error: error => this.loadError.set(adminError(error, 'Không tải được dữ liệu phân công.'))
    });
  }

  setQuery(query: string): void {
    this.query.set(query);
    if (!this.employee()) this.selectEmployee(null);
  }

  selectEmployee(id: number | null): void {
    this.employeeId.set(id);
    this.managerId.set(this.assignmentActive() ? this.assignment()?.managerId ?? null : null);
    this.error.set('');
  }

  location(user: AdminUser): string {
    return this.departments().find(dept => dept.id === user.departmentId)?.name ?? 'Chưa xếp phòng';
  }

  assign(employee: AdminUser): void {
    const manager = this.managerId();
    if (manager === null || this.busy()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.approvals.assignManager(employee.id, manager).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))
    ).subscribe({
      next: assignment => {
        this.assignments.update(items => [...items.filter(item => item.employeeId !== employee.id), assignment]);
        this.notice.set(`Đã phân công ${assignment.managerName} quản lý ${employee.fullName}.`);
      },
      error: error => this.error.set(adminError(error, 'Không lưu được phân công Manager.'))
    });
  }
}
import { DatePipe } from '@angular/common';
