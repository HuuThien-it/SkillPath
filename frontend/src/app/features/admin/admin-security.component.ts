import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { AdminApi, AdminUser, UserPage, adminError } from '../users/admin-api.service';

@Component({
  selector: 'app-admin-security',
  imports: [FormsModule],
  templateUrl: './admin-security.component.html',
  styleUrls: ['../users/user-management.component.css', './admin-reporting.css']
})
export class AdminSecurityComponent implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly result = signal<UserPage | null>(null);
  readonly selected = signal<AdminUser | null>(null);
  readonly loading = signal(false);
  readonly busy = signal(false);
  readonly loadError = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  q = '';
  private appliedQuery = '';

  ngOnInit(): void { this.load(0); }

  search(): void {
    this.appliedQuery = this.q;
    this.load(0);
  }

  load(page: number): void {
    this.cancel();
    this.loading.set(true);
    this.loadError.set('');
    this.api.searchUsers(this.appliedQuery, '', '', page).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false))
    ).subscribe({
      next: result => this.result.set(result),
      error: error => this.loadError.set(adminError(error, 'Không tải được danh sách tài khoản.'))
    });
  }

  confirm(user: AdminUser): void {
    this.error.set('');
    this.notice.set('');
    this.selected.set(user);
  }

  cancel(): void {
    this.selected.set(null);
    this.error.set('');
  }

  revoke(user: AdminUser): void {
    if (this.busy() || this.selected()?.id !== user.id) return;
    this.error.set('');
    this.busy.set(true);
    this.api.revokeSessions(user.id).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))
    ).subscribe({
      next: () => {
        this.selected.set(null);
        this.notice.set(`Đã thu hồi toàn bộ JWT hiện có của ${user.username}.`);
      },
      error: error => this.error.set(adminError(error, 'Không thu hồi được JWT.'))
    });
  }
}
