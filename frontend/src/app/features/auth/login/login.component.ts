import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { GoogleSignInComponent } from '../../../shared/google-signin/google-signin.component';
import { ThemeSwitcherComponent } from '../../../shared/theme/theme-switcher.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, GoogleSignInComponent, ThemeSwitcherComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
  host: { '(window:blur)': 'concealPassword()', '(document:visibilitychange)': 'concealPassword()' }
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  username = '';
  password = '';
  readonly showPassword = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  revealPassword(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || this.busy()) return;
    const button = event.currentTarget as HTMLButtonElement;
    button.setPointerCapture(event.pointerId);
    this.showPassword.set(true);
  }

  concealPassword(): void { this.showPassword.set(false); }

  activatePassword(event: MouseEvent): void {
    // Pointer activation is hold-to-reveal. Keyboard and assistive click toggle.
    if (event.detail === 0 && !this.busy()) this.showPassword.update(value => !value);
  }

  submit(): void {
    this.concealPassword();
    if (!this.username.trim() || !this.password || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.login(this.username.trim(), this.password).subscribe({
      next: () => {
        this.password = '';
        this.showPassword.set(false);
        this.busy.set(false);
        const target = this.route.snapshot.queryParamMap.get('returnUrl');
        // Prevent protocol-relative or backslash-based redirect destinations.
        const safeTarget = target && target.startsWith('/') && !target.startsWith('//')
          && !target.includes('\\') && !target.startsWith('/login')
          ? target : '/dashboard';
        void this.router.navigateByUrl(safeTarget);
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.error.set(err.status === 401 ? 'Tên đăng nhập hoặc mật khẩu không đúng.'
          : 'Không thể đăng nhập. Vui lòng kiểm tra kết nối đến máy chủ.');
      }
    });
  }

  onGoogleLoggedIn(): void {
    this.concealPassword();
    this.password = '';
    const target = this.route.snapshot.queryParamMap.get('returnUrl');
    const safeTarget = target && target.startsWith('/') && !target.startsWith('//')
      && !target.includes('\\') && !target.startsWith('/login')
      ? target : '/dashboard';
    void this.router.navigateByUrl(safeTarget);
  }}
