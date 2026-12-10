import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, OnDestroy, ViewChild, ViewEncapsulation, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.css',
  // Reuse existing dashboard/skills stylesheet during the routing migration.
  encapsulation: ViewEncapsulation.None
})
export class AppShellComponent implements OnDestroy {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly pageTitle = signal(this.titleFor(this.router.url));
  private readonly navigationSubscription: Subscription;

  @ViewChild('accountDetails') private accountDetails?: ElementRef<HTMLDetailsElement>;
  @ViewChild('accountTrigger') private accountTrigger?: ElementRef<HTMLElement>;

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (!this.accountDetails?.nativeElement.open) return;
    event.preventDefault();
    this.closeAccountMenu(true);
  }

  @HostListener('document:pointerdown', ['$event'])
  onOutsidePointerDown(event: Event): void {
    const details = this.accountDetails?.nativeElement;
    if (details?.open && event.target && !details.contains(event.target as Node)) {
      this.closeAccountMenu();
    }
  }

  private closeAccountMenu(restoreFocus = false): void {
    const details = this.accountDetails?.nativeElement;
    if (!details?.open) return;
    details.open = false;
    if (restoreFocus) this.accountTrigger?.nativeElement.focus();
  }


  constructor() {
    this.navigationSubscription = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe(event => {
      this.pageTitle.set(this.titleFor(event.urlAfterRedirects));
      this.closeAccountMenu();
    });
  }

  logout(): void {
    this.closeAccountMenu();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  ngOnDestroy(): void { this.navigationSubscription.unsubscribe(); }

  private titleFor(path: string): string {
    if (path.startsWith('/admin/dashboard')) return 'Tổng quan quản trị';
    if (path.startsWith('/admin/audit')) return 'Nhật ký hoạt động';
    if (path.startsWith('/admin/security')) return 'Bảo mật tài khoản';
    if (path.startsWith('/admin/users')) return 'Quản lý tài khoản';
    if (path.startsWith('/admin/departments')) return 'Quản lý phòng ban';
    if (path.startsWith('/admin/manager-assignments')) return 'Phân công Manager';
    if (path.startsWith('/manager/employees')) return 'Quản lý nhân viên';
    if (path.startsWith('/manager/development')) return 'Phát triển năng lực';
    if (path.startsWith('/manager/reports')) return 'Báo cáo năng lực nhân viên';
    if (path.startsWith('/hr/employees')) return 'Hồ sơ nhân viên';
    if (path.startsWith('/hr/training')) return 'Nhu cầu đào tạo';
    if (path.startsWith('/people-search')) return 'Tìm kiếm nhân sự';
    if (path.startsWith('/approvals')) return this.auth.user()?.role === 'MANAGER' ? 'Đánh giá kỹ năng' : 'Xét duyệt kỹ năng';
    if (path.startsWith('/roadmap')) return 'Lộ trình phát triển';
    if (path.startsWith('/positions')) return this.auth.user()?.role === 'HR' ? 'Khung năng lực' : 'Skill Gap';
    if (path.startsWith('/skills')) return 'Danh mục kỹ năng';
    if (path.startsWith('/evidence')) return 'Chứng chỉ và minh chứng';
    if (path.startsWith('/projects')) return 'Lịch sử dự án';
    if (path.startsWith('/job-recommendations')) return 'Gợi ý vị trí công việc';
    if (path.startsWith('/my-skills')) return 'Kỹ năng của tôi';
    if (path.startsWith('/profile')) return 'Hồ sơ cá nhân';
    return 'Tổng quan';
  }
}
