import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, finalize, forkJoin } from 'rxjs';
import { AdminApi, AdminUser, Department, DepartmentDetails, adminError } from './admin-api.service';

@Component({
  selector: 'app-department-management',
  imports: [DatePipe, FormsModule],
  templateUrl: './department-management.component.html',
  styleUrl: './user-management.component.css'
})
export class DepartmentManagementComponent implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly departments = signal<Department[]>([]);
  readonly directory = signal<Department[]>([]);
  readonly accounts = signal<AdminUser[]>([]);
  readonly detail = signal<DepartmentDetails | null>(null);
  readonly loading = signal(false);
  readonly loadingDetail = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly creating = signal(false);
  query = '';
  statusFilter = '';
  code = '';
  newName = '';
  name = '';
  active = true;
  accountId: number | null = null;
  private filters = { query: '', active: '' };

  ngOnInit(): void {
    this.load();
  }

  search(): void {
    this.filters = { query: this.query, active: this.statusFilter };
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set('');
    forkJoin({
      departments: this.api.departments(this.filters.query, this.filters.active),
      directory: this.api.departments(),
      accounts: this.api.users()
    }).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: ({ departments, directory, accounts }) => {
        this.departments.set(departments);
        this.directory.set(directory);
        this.accounts.set(accounts);
      },
      error: error => this.loadError.set(adminError(error, 'Không tải được dữ liệu phòng ban.'))
    });
  }

  open(id: number): void {
    this.error.set('');
    this.creating.set(false);
    this.detail.set(null);
    this.accountId = null;
    this.loadingDetail.set(true);
    this.api.department(id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loadingDetail.set(false))
    ).subscribe({
      next: detail => {
        this.detail.set(detail);
        this.name = detail.department.name;
        this.active = detail.department.active;
      },
      error: error => this.error.set(adminError(error, 'Không tải được chi tiết phòng ban.'))
    });
  }

  openCreate(): void {
    this.detail.set(null);
    this.error.set('');
    this.notice.set('');
    this.code = '';
    this.newName = '';
    this.creating.set(true);
  }

  create(): void {
    this.save(this.api.createDepartment(this.code, this.newName), 'Đã tạo phòng ban.', department => {
      this.open(department.id);
    });
  }

  update(department: Department): void {
    this.save(this.api.updateDepartment(department.id, this.name, this.active), 'Đã cập nhật phòng ban.', updated => {
      this.open(updated.id);
    });
  }

  move(department: Department): void {
    if (this.accountId === null) return;
    this.save(this.api.moveMember(this.accountId, department.id), 'Đã cập nhật phòng ban của thành viên.', () => {
      this.open(department.id);
    });
  }

  candidates(department: Department): AdminUser[] {
    return this.accounts().filter(user => user.departmentId !== department.id &&
      (user.role === 'EMPLOYEE' || user.role === 'MANAGER' || user.departmentId !== null));
  }

  location(user: AdminUser): string {
    return this.directory().find(dept => dept.id === user.departmentId)?.code ?? 'Chưa xếp phòng';
  }

  private save<T>(request: Observable<T>, message: string, onSuccess: (value: T) => void): void {
    if (this.busy()) return;
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: value => {
        onSuccess(value);
        this.notice.set(message);
        this.load();
      },
      error: error => this.error.set(adminError(error, 'Không lưu được thay đổi phòng ban.'))
    });
  }
}
