import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { AppUser, CreateUserPayload, UserRole } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { AdminApi, AdminUser, UserPage, adminError } from './admin-api.service';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'app-user-management',
  imports: [AvatarComponent, FormsModule, RouterLink],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css'
})
export class UserManagementComponent implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly roles: UserRole[] = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
  readonly results = signal<UserPage | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly loadError = signal('');
  readonly notice = signal('');
  readonly creating = signal(false);
  readonly createdEmployee = signal<AppUser | null>(null);
  readonly editing = signal<AdminUser | null>(null);
  draft = this.emptyDraft();
  fullName = '';
  role: UserRole = 'EMPLOYEE';
  query = '';
  roleFilter: UserRole | '' = '';
  statusFilter = '';
  private filters: { query: string; role: UserRole | ''; active: string } = {
    query: '', role: '', active: ''
  };

  ngOnInit(): void {
    this.load(0);
  }

  search(): void {
    this.filters = { query: this.query, role: this.roleFilter, active: this.statusFilter };
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.loadError.set('');
    const { query, role, active } = this.filters;
    this.api.searchUsers(query, role, active, page).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: result => {
        if (page > 0 && page >= result.totalPages) {
          this.load(Math.max(0, result.totalPages - 1));
          return;
        }
        this.results.set(result);
        this.loading.set(false);
      },
      error: error => {
        this.loading.set(false);
        this.loadError.set(adminError(error, 'Không tải được danh sách tài khoản.'));
      }
    });
  }

  openCreate(): void {
    this.editing.set(null);
    this.clearFeedback();
    this.draft = this.emptyDraft();
    this.creating.set(true);
  }

  openEdit(user: AdminUser): void {
    this.creating.set(false);
    this.clearFeedback();
    this.editing.set(user);
    this.fullName = user.fullName;
    this.role = user.role;
  }

  closeForm(): void {
    this.creating.set(false);
    this.editing.set(null);
    this.draft = this.emptyDraft();
    this.error.set('');
  }

  create(): void {
    const payload = { ...this.draft, fullName: this.draft.fullName.trim() };
    if (payload.fullName.length < 2) {
      this.error.set('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }
    if (new TextEncoder().encode(payload.password).length > 72) {
      this.error.set('Mật khẩu vượt quá 72 byte UTF-8.');
      return;
    }
    this.save(this.api.createUser(payload), 'Đã tạo tài khoản.', user => {
      this.closeForm();
      if (user.role === 'EMPLOYEE') this.createdEmployee.set(user);
    });
  }

  rename(user: AdminUser): void {
    const name = this.fullName.trim();
    if (name.length < 2) {
      this.error.set('Họ và tên phải có ít nhất 2 ký tự.');
      return;
    }
    this.save(this.api.renameUser(user.id, name), 'Đã cập nhật họ và tên.', updated => {
      this.editing.set({ ...user, fullName: updated.fullName });
    });
  }

  updateRole(user: AdminUser): void {
    this.save(this.api.changeRole(user.id, this.role), 'Đã đổi vai trò và thu hồi các phiên trước đó.', updated => {
      this.editing.update(editing => editing?.id === user.id ? { ...editing, role: updated.role } : editing);
    });
  }

  updateStatus(user: AdminUser): void {
    this.save(this.api.changeStatus(user.id, !user.active),
      user.active ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', updated => {
        this.editing.update(editing => editing?.id === user.id ? { ...editing, active: updated.active } : editing);
      });
  }

  private save(request: Observable<AppUser>, message: string, onSuccess: (user: AppUser) => void): void {
    if (this.busy()) return;
    this.clearFeedback();
    this.busy.set(true);
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: user => {
        onSuccess(user);
        this.notice.set(message);
        this.load(this.results()?.page ?? 0);
      },
      error: error => this.error.set(adminError(error, 'Không lưu được thay đổi tài khoản.'))
    });
  }

  private clearFeedback(): void {
    this.createdEmployee.set(null);
    this.error.set('');
    this.notice.set('');
  }

  private emptyDraft(): CreateUserPayload {
    return { username: '', fullName: '', password: '', role: 'EMPLOYEE' };
  }
}
