import { DatePipe } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { adminError } from '../users/admin-api.service';

const actions = {
  ACCOUNT_CREATED: 'Tạo tài khoản',
  ACCOUNT_UPDATED: 'Sửa họ tên',
  ACCOUNT_LOCKED: 'Khóa tài khoản',
  ACCOUNT_UNLOCKED: 'Mở khóa tài khoản',
  ROLE_CHANGED: 'Đổi vai trò',
  DEPARTMENT_CREATED: 'Tạo phòng ban',
  DEPARTMENT_UPDATED: 'Cập nhật phòng ban',
  DEPARTMENT_MOVED: 'Xếp hoặc chuyển phòng',
  MANAGER_ASSIGNED: 'Gán Manager',
  MANAGER_CHANGED: 'Đổi Manager',
  SESSIONS_REVOKED: 'Thu hồi JWT'
};

type Action = keyof typeof actions;
type TargetType = 'ACCOUNT' | 'DEPARTMENT';

interface Entry {
  id: string;
  action: Action;
  actor: string;
  targetType: TargetType;
  target: string;
  targetId: number;
  before: string | null;
  after: string;
  changedAt: string;
}

interface AuditPage { items: Entry[]; page: number; totalPages: number; totalElements: number; }

@Component({
  selector: 'app-admin-audit',
  imports: [DatePipe, FormsModule],
  templateUrl: './admin-audit.component.html',
  styleUrls: ['../users/user-management.component.css', './admin-reporting.css']
})
export class AdminAuditComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly result = signal<AuditPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly actions = actions;
  readonly actionOptions = Object.keys(actions) as Action[];
  q = '';
  action: Action | '' = '';
  targetType: TargetType | '' = '';
  from = '';
  to = '';
  private filters = new HttpParams();

  ngOnInit(): void { this.search(); }

  search(): void {
    if (this.from && this.to && this.from > this.to) {
      this.error.set('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
      return;
    }
    this.filters = new HttpParams().set('q', this.q);
    for (const [key, value] of Object.entries({
      action: this.action, targetType: this.targetType, from: this.from, to: this.to
    })) {
      if (value) this.filters = this.filters.set(key, value);
    }
    this.load(0);
  }

  load(page: number): void {
    this.loading.set(true);
    this.error.set('');
    this.http.get<AuditPage>('/api/admin/audit', { params: this.filters.set('page', page) }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))
    ).subscribe({
      next: result => this.result.set(result),
      error: error => this.error.set(adminError(error, 'Không tải được nhật ký hoạt động.'))
    });
  }

  describe(action: Action, value: string | null): string {
    if (value === null) return '—';
    if (action === 'SESSIONS_REVOKED') return 'Phiên bản ' + value;
    if (action === 'ACCOUNT_LOCKED' || action === 'ACCOUNT_UNLOCKED') {
      return value === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa';
    }
    if (action === 'DEPARTMENT_CREATED' || action === 'DEPARTMENT_UPDATED') {
      return value.replace(/ · ACTIVE$/, ' · Hoạt động').replace(/ · INACTIVE$/, ' · Đã ngừng');
    }
    return value;
  }
}
