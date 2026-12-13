import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, finalize } from 'rxjs';
import { ApprovalService } from '../../core/services/approval.service';
import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { SearchableComboboxComponent, SearchOption } from '../../shared/searchable-combobox.component';
import { AdminApi, AssignmentDetails, Department, adminError } from './admin-api.service';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'app-manager-assignment',
  imports: [AvatarComponent, FormsModule, DatePipe, RouterLink, SearchableComboboxComponent],
  templateUrl: './manager-assignment.component.html',
  styleUrl: './user-management.component.css'
})
export class ManagerAssignmentComponent {
  private readonly api = inject(AdminApi);
  private readonly approvals = inject(ApprovalService);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly selected = signal<SearchOption | null>(null);
  readonly details = signal<AssignmentDetails | null>(null);
  readonly departments = signal<Department[]>([]);
  readonly departmentError = signal('');
  readonly searchEmployees = (q: string, page: number) => this.api.people(q, page);
  managerId: number | null = null;
  departmentId: number | null = null;

  ngOnInit() {
    this.loadDepartments();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = Number(params.get('employeeId'));
      this.load(Number.isSafeInteger(id) && id > 0 ? id : null);
    });
  }

  loadDepartments() {
    this.departmentError.set('');
    this.api.departments('', 'true').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: departments => this.departments.set(departments),
      error: error => this.departmentError.set(adminError(error, 'Không tải được phòng ban.'))
    });
  }

  select(employee: SearchOption | null) {
    this.selected.set(employee);
    this.notice.set('');
    this.error.set('');
    void this.router.navigate([], {relativeTo: this.route, queryParams: {employeeId: employee?.id ?? null}});
  }

  load(id: number | null) {
    this.request?.unsubscribe();
    this.details.set(null);
    this.loadError.set('');
    this.managerId = null;
    this.departmentId = null;
    if (id == null) {
      this.selected.set(null);
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    this.request = this.api.assignmentDetails(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: context => {
        this.details.set(context);
        this.selected.set(context.employee);
        this.loading.set(false);
      },
      error: error => {
        this.loadError.set(adminError(error, 'Không tải được hồ sơ phân công.'));
        this.loading.set(false);
      }
    });
  }

  refresh() { this.load(Number(this.route.snapshot.queryParamMap.get('employeeId')) || null); }

  async move(context: AssignmentDetails) {
    const department = this.departments().find(option => option.id === this.departmentId);
    if (this.busy() || !department) return;
    if (!await this.confirm.ask({title: 'Xếp phòng cho nhân viên?',
      message: `Xếp ${context.employee.fullName} vào ${department.name}. Phạm vi quản lý cũ có thể hết hiệu lực.`,
      confirmLabel: 'Xác nhận xếp phòng'})) return;
    if (this.details() !== context || this.busy()) return;
    this.beginSave();
    this.api.moveMember(context.employee.id, department.id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))
    ).subscribe({
      next: () => {
        this.notice.set(`Đã xếp ${context.employee.fullName} vào ${department.name}.`);
        this.load(context.employee.id);
      },
      error: error => this.error.set(adminError(error, 'Không lưu được phòng ban.'))
    });
  }

  assign(context: AssignmentDetails) {
    const manager = this.managerId;
    if (manager === null || this.busy() || context.assignment?.managerId === manager) return;
    this.beginSave();
    const snapshot = {departmentId: context.employee.departmentId, assignedAt: context.assignment?.assignedAt ?? null};
    this.approvals.assignManager(context.employee.id, manager, snapshot).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))
    ).subscribe({
      next: assignment => {
        this.notice.set(`Đã phân công ${assignment.managerName} quản lý ${context.employee.fullName}.`);
        this.load(context.employee.id);
      },
      error: error => {
        this.error.set(adminError(error, 'Không lưu được phân công Manager.'));
        this.load(context.employee.id);
      }
    });
  }

  private beginSave() {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
  }
}
