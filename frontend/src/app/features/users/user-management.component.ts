import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppUser, CreateUserPayload, UserRole } from '../../core/models/auth.model';
import { AuthService } from '../../core/services/auth.service';
import { ApprovalService } from '../../core/services/approval.service';
import { ManagerAssignment } from '../../core/models/approval.model';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css'
})
export class UserManagementComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  private readonly assignmentsApi = inject(ApprovalService);
  readonly users = signal<AppUser[]>([]);
  readonly assignments = signal<ManagerAssignment[]>([]);
  readonly assigningId = signal<number | null>(null);
  readonly updatingStatusId = signal<number | null>(null);
  managerDraft: Record<number, number | null> = {};
  get employees(): AppUser[] { return this.users().filter(u => u.active && u.role === 'EMPLOYEE'); }
  get managers(): AppUser[] { return this.users().filter(u => u.active && u.role === 'MANAGER'); }
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly roles: UserRole[] = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
  draft: CreateUserPayload = this.empty();

  ngOnInit(): void { this.load(); this.loadAssignments(); }

  loadAssignments(): void {
    this.assignmentsApi.getAssignments().subscribe({
      next: values => {
        this.assignments.set(values);
        for (const value of values) this.managerDraft[value.employeeId] = value.managerId;
      },
      error: () => this.error.set('Không thể tải dữ liệu phân công Manager.')
    });
  }

  assign(employeeId: number): void {
    const managerId = this.managerDraft[employeeId];
    if (!managerId || this.assigningId() !== null) return;
    this.error.set('');
    this.notice.set('');
    this.assigningId.set(employeeId);
    this.assignmentsApi.assignManager(employeeId, managerId).subscribe({
      next: value => {
        this.assigningId.set(null);
        this.notice.set('Đã phân công ' + value.managerName + ' quản lý nhân viên.');
        this.loadAssignments();
      },
      error: (err: HttpErrorResponse) => {
        this.assigningId.set(null);
        this.error.set(err.error?.message || `Không thể phân công Manager (HTTP ${err.status}).`);
      }
    });
  }

  load(): void {
    this.http.get<AppUser[]>('/api/users').subscribe({
      next: values => this.users.set(values),
      error: () => this.error.set('Không tải được danh sách tài khoản.')
    });
  }

  create(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    this.http.post<AppUser>('/api/users', this.draft).subscribe({
      next: user => {
        this.busy.set(false);
        this.draft = this.empty();
        this.notice.set(`Đã tạo tài khoản ${user.username}.`);
        this.load();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(err.status === 409 ? 'Tên đăng nhập đã tồn tại.' :
          (err.error?.message ?? err.error?.detail ?? `Không tạo được tài khoản (HTTP ${err.status}).`));
      }
    });
  }

  changeStatus(user: AppUser): void {
    if (this.updatingStatusId() !== null) return;
    this.updatingStatusId.set(user.id);
    this.error.set('');
    this.notice.set('');
    this.http.put<AppUser>(`/api/users/${user.id}/status`, { active: !user.active }).subscribe({
      next: updated => {
        this.updatingStatusId.set(null);
        this.users.update(users => users.map(item => item.id === updated.id ? updated : item));
        this.notice.set(updated.active ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
      },
      error: (err: HttpErrorResponse) => {
        this.updatingStatusId.set(null);
        this.error.set(err.error?.detail || `Không thể cập nhật trạng thái (HTTP ${err.status}).`);
      }
    });
  }

  private empty(): CreateUserPayload {
    return { username: '', fullName: '', password: '', role: 'EMPLOYEE' };
  }
}
