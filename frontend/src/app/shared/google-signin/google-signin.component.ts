import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnDestroy, Output, ViewChild, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

interface GoogleCredential { credential: string; }
interface GoogleSdk {
  accounts: {
    id: {
      initialize(options: { client_id: string; callback: (response: GoogleCredential) => void; auto_select?: boolean; ux_mode?: string }): void;
      renderButton(element: HTMLElement, options: { theme: string; size: string; text: string; shape: string; width: number; logo_alignment: string; locale: string }): void;
    };
  };
}
interface GoogleConfiguration { enabled: boolean; clientId: string; }

declare global { interface Window { google?: GoogleSdk; } }

/** Official Google Identity Services button; never imitates Google's sign-in UI. */
@Component({
  selector: 'app-google-signin',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="sp-google-block">
      <div #buttonHost class="sp-google-button" aria-label="Đăng nhập SkillPath bằng Google"></div>
      <p *ngIf="loading()" class="sp-google-hint" role="status">Đang tải Google Sign-In...</p>
      <p *ngIf="!loading() && !enabled()" class="sp-google-hint">Google chưa được cấu hình. Cần Google Web Client ID trong môi trường backend.</p>
      <p *ngIf="error()" class="sp-google-error" role="alert">{{ error() }}</p>
      <p *ngIf="message()" class="sp-google-success" role="status">{{ message() }}</p>
      <p *ngIf="busy()" class="sp-google-hint">Đang xác thực Google...</p>
    </div>
  `,
  styles: [`
    :host{display:block;width:100%;min-width:0}
    .sp-google-block{width:100%;min-width:0}
    .sp-google-button{display:flex;justify-content:center;min-height:42px;max-width:100%;overflow:hidden}
    .sp-google-hint{font-size:12px;color:#756E89;text-align:center;margin:8px 0 0;line-height:1.6}
    .sp-google-error{font-size:12px;line-height:1.6;color:#B33150;background:#FFF0F3;border-radius:8px;padding:10px;margin:9px 0 0}
    .sp-google-success{font-size:12px;line-height:1.6;color:#087E67;background:#E6F7F0;border-radius:8px;padding:10px;margin:9px 0 0}
  `]
})
export class GoogleSignInComponent implements AfterViewInit, OnDestroy {
  @Input() mode: 'login' = 'login';
  @Output() loggedIn = new EventEmitter<void>();
  @ViewChild('buttonHost', { static: true }) buttonHost!: ElementRef<HTMLElement>;

  private static sdkPromise: Promise<void> | null = null;
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly zone = inject(NgZone);
  private destroyed = false;
  readonly loading = signal(true);
  readonly enabled = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');

  ngAfterViewInit(): void {
    this.http.get<GoogleConfiguration>('/api/auth/google/config').subscribe({
      next: config => {
        if (this.destroyed) return;
        if (!config.enabled || !config.clientId) { this.loading.set(false); return; }
        this.enabled.set(true);
        GoogleSignInComponent.loadSdk()
          .then(() => {
            if (this.destroyed || !window.google) return;
            window.google.accounts.id.initialize({
              client_id: config.clientId,
              callback: credential => this.zone.run(() => this.handleCredential(credential)),
              auto_select: false,
              ux_mode: 'popup'
            });
            const element = this.buttonHost.nativeElement;
            window.google.accounts.id.renderButton(element, {
              theme: 'outline', size: 'large',
              text: 'signin_with',
              shape: 'rectangular', width: Math.min(Math.max(element.clientWidth || 310, 230), 380),
              logo_alignment: 'left', locale: 'vi'
            });
            this.loading.set(false);
          }).catch(() => {
            if (!this.destroyed) {
              this.loading.set(false);
              this.error.set('Không tải được dịch vụ Google. Kiểm tra kết nối Internet hoặc tiện ích chặn quảng cáo.');
            }
          });
      },
      error: () => {
        if (!this.destroyed) {
          this.loading.set(false);
          this.error.set('Không đọc được cấu hình Google từ Spring Boot.');
        }
      }
    });
  }

  private static loadSdk(): Promise<void> {
    if (window.google?.accounts?.id) return Promise.resolve();
    if (!this.sdkPromise) {
      this.sdkPromise = new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = () => window.google?.accounts?.id ? resolve() : reject(new Error('Google API unavailable'));
        script.onerror = () => reject(new Error('Google script failed'));
        document.head.appendChild(script);
      }).catch(err => { this.sdkPromise = null; throw err; });
    }
    return this.sdkPromise;
  }

  private handleCredential(response: GoogleCredential): void {
    if (this.destroyed || this.busy() || !response.credential) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    this.auth.loginWithGoogle(response.credential).subscribe({
      next: () => { this.busy.set(false); this.loggedIn.emit(); },
      error: error => { this.busy.set(false); this.error.set(this.errorText(error)); }
    });
  }

  private errorText(err: HttpErrorResponse): string {
    if (err.status === 403) return 'Không tìm thấy tài khoản SkillPath có email Google này. Đăng nhập bằng mật khẩu và cập nhật đúng email trong Hồ sơ cá nhân.';
    if (err.status === 409) return 'Email đã bị trùng hoặc tài khoản đã gắn với Google khác. Hãy kiểm tra hồ sơ hoặc liên hệ Admin.';
    if (err.status === 503) return 'Máy chủ chưa cấu hình Google Web Client ID.';
    if (err.status === 401) return 'Không xác minh được tài khoản Google. Vui lòng thử lại.';
    return 'Không thể đăng nhập bằng Google. Vui lòng kiểm tra kết nối Spring Boot.';
  }

  ngOnDestroy(): void { this.destroyed = true; }
}
