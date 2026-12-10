import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

type Step = 'email' | 'otp' | 'password' | 'done';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.css'
})
export class ForgotPasswordComponent {
  private readonly http = inject(HttpClient);
  readonly step = signal<Step>('email');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  email = '';
  otp = '';
  newPassword = '';
  confirmPassword = '';
  showPassword = false;
  showConfirmPassword = false;
  private resetToken = '';

  get conditions(): { text: string; ok: boolean }[] {
    const p = this.newPassword;
    return [
      { text: 'Từ 8 đến 100 ký tự', ok: p.length >= 8 && p.length <= 100 },
      { text: 'Có ít nhất một chữ hoa (A-Z)', ok: /[A-Z]/.test(p) },
      { text: 'Có ít nhất một chữ thường (a-z)', ok: /[a-z]/.test(p) },
      { text: 'Có ít nhất một chữ số (0-9)', ok: /[0-9]/.test(p) },
      { text: 'Có ít nhất một ký tự đặc biệt', ok: /[^A-Za-z0-9\s]/.test(p) }
    ];
  }

  get passwordValid(): boolean {
    return this.conditions.every(item => item.ok);
  }

  sendCode(): void {
    if (this.busy() || !this.validEmail()) return;
    this.request('/api/auth/password/forgot', { email: this.email.trim() }, () => {
      this.otp = '';
      this.step.set('otp');
      this.notice.set('OTP đã gửi đến email của bạn. Mã có hiệu lực 5 phút.');
    });
  }

  // SKILLPATH_OTP_IME_ERROR_FIX_V2
  // Track actual input events instead of buffered ngModel changes during Vietnamese IME composition.
  get otpReady(): boolean {
    return /^[0-9]{6}$/.test(this.otp);
  }

  onOtpInput(event: Event): void {
    const field = event.target as HTMLInputElement;
    const cleaned = field.value.normalize('NFKC').replace(/[^0-9]/g, '').slice(0, 6);
    this.otp = cleaned;
    const composing = event.type !== 'compositionend' &&
      !!(event as InputEvent).isComposing;
    if (!composing && field.value !== cleaned) {
      field.value = cleaned;
    }
    if (this.error() === 'Bạn đã nhập sai OTP' ||
        this.error() === 'Vui lòng nhập đúng mã OTP gồm 6 chữ số.') {
      this.error.set('');
    }
  }

  verifyCode(): void {
    if (this.busy() || !this.validEmail() || !/^[0-9]{6}$/.test(this.otp)) {
      this.error.set('Vui lòng nhập đúng mã OTP gồm 6 chữ số.');
      return;
    }
    this.request<{ resetToken: string; message: string }>('/api/auth/password/verify',
      { email: this.email.trim(), otp: this.otp }, response => {
        this.resetToken = response.resetToken;
        this.otp = '';
        this.step.set('password');
        this.notice.set('Xác minh thành công. Hãy đặt mật khẩu mới trong 10 phút.');
      });
  }

  resetPassword(): void {
    if (this.busy()) return;
    if (!this.passwordValid) {
      this.error.set('Mật khẩu chưa đáp ứng đủ 5 điều kiện bảo mật bên dưới.');
      return;
    }
    if (this.confirmPassword !== this.newPassword) {
      this.error.set('Mật khẩu nhập lại không khớp.');
      return;
    }
    if (!this.resetToken) {
      this.error.set('Bạn cần xác minh OTP trước khi đổi mật khẩu.');
      this.step.set('otp');
      return;
    }
    this.request('/api/auth/password/reset',
      { email: this.email.trim(), resetToken: this.resetToken, newPassword: this.newPassword },
      () => {
        this.newPassword = '';
        this.confirmPassword = '';
        this.resetToken = '';
        this.step.set('done');
        this.notice.set('Đổi mật khẩu thành công. Bạn có thể đăng nhập ngay.');
      });
  }

  resendCode(): void { this.sendCode(); }

  private validEmail(): boolean {
    const good = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email.trim()) && this.email.trim().length <= 160;
    if (!good) this.error.set('Nhập địa chỉ email hợp lệ đã lưu trong Hồ sơ cá nhân.');
    return good;
  }

  private request<T extends object = { message: string }>(
    endpoint: string, payload: object, onSuccess: (value: T) => void
  ): void {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    this.http.post<T>(endpoint, payload).subscribe({
      next: (response) => { this.busy.set(false); onSuccess(response); },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        // SKILLPATH_OTP_REAL_ERROR_FIX_V3
        // Only report "wrong OTP" when the backend confirms that outcome.
        const apiMessage = typeof err.error?.message === 'string' ? err.error.message
          : typeof err.error?.detail === 'string' ? err.error.detail : '';
        if (endpoint.startsWith('/api/auth/password/') && err.status === 404) {
          this.error.set('Tài khoản không hợp lệ');
          return;
        }
        if (endpoint.endsWith('/verify') && (err.status === 422 ||
            (err.status === 400 && /(?:Mã OTP không đúng|Bạn đã nhập sai OTP)/i.test(apiMessage)))) {
          this.error.set('Bạn đã nhập sai OTP');
          return;
        }
        if (endpoint.startsWith('/api/auth/password/') && err.status === 401) {
          this.error.set('Yêu cầu chưa được xác thực. Vui lòng thử lại hoặc liên hệ quản trị viên.');
          return;
        }
        const detail = typeof err.error?.detail === 'string' ? err.error.detail
          : typeof err.error?.message === 'string' ? err.error.message : '';
        if (err.status === 401) {
          this.error.set('API Quên mật khẩu đang yêu cầu đăng nhập (HTTP 401). Hãy khởi động lại Spring Boot để cập nhật quyền truy cập.');
        } else if (err.status === 404) {
          this.error.set('Tài khoản không hợp lệ');
        } else if (endpoint.endsWith('/verify') && (err.status === 422 ||
          (err.status === 400 && /(?:Mã OTP không đúng|Bạn đã nhập sai OTP)/i.test(detail)))) {
          this.error.set('Bạn đã nhập sai OTP');
        } else if (err.status === 429) {
          this.error.set(detail || 'Quá nhiều yêu cầu. Vui lòng thử lại sau.');
        } else if (err.status === 503) {
          this.error.set('Chưa cấu hình dịch vụ gửi email OTP. Liên hệ quản trị viên.');
        } else if (err.status === 0) {
          this.error.set('Không kết nối được Spring Boot. Kiểm tra backend cổng 8080.');
        } else {
          this.error.set(detail || 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
        }
      }
    });
  }
}
