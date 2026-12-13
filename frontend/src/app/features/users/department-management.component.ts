import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { SearchableComboboxComponent, SearchOption } from '../../shared/searchable-combobox.component';
import { AdminApi, Department, DepartmentDetails, adminError } from './admin-api.service';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'app-department-management',
  imports: [AvatarComponent, DatePipe, FormsModule, SearchableComboboxComponent],
  templateUrl: './department-management.component.html',
  styleUrl: './user-management.component.css'
})
export class DepartmentManagementComponent implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly departments = signal<Department[]>([]);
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
  readonly account = signal<SearchOption | null>(null);
  readonly searchAccounts = (q: string, page: number) => this.api.people(q, page, this.detail()?.department.id);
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
    this.api.departments(this.filters.query, this.filters.active).pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))).subscribe({
      next: departments => this.departments.set(departments),
      error: error => this.loadError.set(adminError(error, 'Không tải được dữ liệu phòng ban.'))
    });
  }

  open(id: number): void {
    this.error.set('');
    this.creating.set(false);
    this.detail.set(null);
    this.account.set(null);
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
    const account = this.account();
    if (!account) return;
    this.save(this.api.moveMember(account.id, department.id), 'Đã cập nhật phòng ban của thành viên.', () => {
      this.open(department.id);
    });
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
