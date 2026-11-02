import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppUser, CreateUserPayload, UserRole } from '../../core/models/auth.model';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css'
})
export class UserManagementComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly users = signal<AppUser[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly roles: UserRole[] = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
  draft: CreateUserPayload = this.empty();

  ngOnInit(): void { this.load(); }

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

  private empty(): CreateUserPayload {
    return { username: '', fullName: '', password: '', role: 'EMPLOYEE' };
  }
}
