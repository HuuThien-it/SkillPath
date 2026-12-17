import { CommonModule } from '@angular/common';
import { afterNextRender, Component, ElementRef, HostListener, Injector, OnDestroy, ViewChild, ViewEncapsulation, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { NotificationBellComponent } from '../shared/notification-bell.component';
import { IconComponent } from '../shared/icon.component';
import { AvatarComponent } from '../shared/avatar.component';
import { NAVIGATION_GROUPS } from './navigation-groups';
import { CommandPaletteComponent } from './command-palette.component';
import { ThemeSwitcherComponent } from '../shared/theme/theme-switcher.component';
import { ConfirmDialogComponent, ConfirmDialogService } from '../shared/confirm-dialog.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, IconComponent, ConfirmDialogComponent, NotificationBellComponent, AvatarComponent, CommandPaletteComponent, ThemeSwitcherComponent],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.css',
  // Reuse existing dashboard/skills stylesheet during the routing migration.
  encapsulation: ViewEncapsulation.None
})
export class AppShellComponent implements OnDestroy {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly confirmations = inject(ConfirmDialogService);
  readonly navigationOpen = signal(false);
  readonly navigationCompact = signal(this.readCompactPreference());
  readonly desktop = signal(window.matchMedia('(min-width: 801px)').matches);
  readonly pageTitle = signal(this.titleFor(this.router.url));
  private readonly navigationSubscription: Subscription;
  private readonly groupState = signal<Record<string, boolean>>({});
  readonly navigationGroups = computed(() => {
    const role = this.auth.user()?.role;
    return NAVIGATION_GROUPS.map(group => ({...group,
      links: group.links.filter(link => role && link.roles.includes(role))
    })).filter(group => group.links.length);
  });

  expanded(groupId: string): boolean {
    return this.groupState()[groupId] ?? (groupId === 'overview' || groupId === 'work');
  }

  toggleGroup(groupId: string): void {
    this.groupState.update(state => ({...state, [groupId]: !this.expanded(groupId)}));
    this.saveGroups();
  }

  private readCompactPreference(): boolean {
    try { return localStorage.getItem(this.groupStorageKey() + '.compact') === 'true'; }
    catch { return false; }
  }

  private restoreGroups(): void {
    try {
      const stored = localStorage.getItem(this.groupStorageKey());
      if (stored) this.groupState.set(JSON.parse(stored));
    } catch { /* Navigation is still available when storage is disabled. */ }
  }

  private saveGroups(): void {
    try { localStorage.setItem(this.groupStorageKey(), JSON.stringify(this.groupState())); }
    catch { /* Navigation state is optional. */ }
  }

  private groupStorageKey(): string {
    return 'skillpath.navigation.' + this.auth.user()?.username;
  }

  private openCurrentGroup(url: string): void {
    const path = url.split(/[?#]/, 1)[0];
    const group = this.navigationGroups().find(candidate =>
      candidate.links.some(link => path === link.path || path.startsWith(link.path + '/')));
    if (group) this.groupState.update(state => ({...state, [group.id]: true}));
  }

  @ViewChild('accountDetails') private accountDetails?: ElementRef<HTMLDetailsElement>;
  @ViewChild('accountTrigger') private accountTrigger?: ElementRef<HTMLElement>;
  @ViewChild('navigationTrigger') private navigationTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('navigationClose') private navigationClose?: ElementRef<HTMLButtonElement>;
  @ViewChild('pageContent') private pageContent?: ElementRef<HTMLElement>;

  @HostListener('document:keydown.escape', ['$event'])
  onEscape(event: Event): void {
    if (this.navigationOpen()) {
      event.preventDefault();
      this.closeNavigation();
      return;
    }
    if (!this.accountDetails?.nativeElement.open) return;
    event.preventDefault();
    this.closeAccountMenu(true);
  }

  openNavigation(): void {
    this.closeAccountMenu();
    this.navigationOpen.set(true);
    afterNextRender(() => this.navigationClose?.nativeElement.focus(), { injector: this.injector });
  }

  closeNavigation(destination: 'trigger' | 'content' | 'none' = 'trigger'): void {
    if (!this.navigationOpen()) return;
    this.navigationOpen.set(false);
    if (destination === 'none') return;
    afterNextRender(() => {
      const element = destination === 'trigger' ? this.navigationTrigger : this.pageContent;
      element?.nativeElement.focus();
    }, { injector: this.injector });
  }

  @HostListener('window:resize')
  onViewportResize(): void {
    this.desktop.set(window.matchMedia('(min-width: 801px)').matches);
    if (this.navigationOpen() && this.desktop()) {
      this.closeNavigation('none');
    }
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
    effect(() => {
      const compact = this.navigationCompact();
      if (!this.auth.user()) return;
      try { localStorage.setItem(this.groupStorageKey() + '.compact', String(compact)); }
      catch { /* Navigation remains available without storage. */ }
    });
    this.restoreGroups();
    this.openCurrentGroup(this.router.url);
    this.navigationSubscription = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe(event => {
      this.pageTitle.set(this.titleFor(event.urlAfterRedirects));
      this.openCurrentGroup(event.urlAfterRedirects);
      this.closeAccountMenu();
      this.closeNavigation('content');
      if (this.confirmations.active()) this.confirmations.finish(false);
    });
  }

  logout(): void {
    this.closeAccountMenu();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  ngOnDestroy(): void {
    this.navigationSubscription.unsubscribe();
    if (this.confirmations.active()) this.confirmations.finish(false);
  }

  private titleFor(path: string): string {
    if (path.startsWith('/training')) return ({ADMIN: 'Tổng quan đào tạo', HR: 'Quản lý đào tạo', MANAGER: 'Đào tạo đội ngũ', EMPLOYEE: 'Học tập của tôi'}[this.auth.user()?.role ?? 'EMPLOYEE']);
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
    if (path.startsWith('/talent-intelligence')) return 'Talent Intelligence';
    if (path.startsWith('/talent-analytics')) return 'Phân tích nhân tài';
    if (path.startsWith('/hr/training')) return 'Nhu cầu đào tạo';
    if (path.startsWith('/assessment-cycles/mine')) return 'Chu kỳ đánh giá của tôi';
    if (path.startsWith('/assessment-cycles')) return 'Chu kỳ đánh giá';
    if (path.startsWith('/work-center')) return 'Trung tâm công việc';
    if (path.startsWith('/notifications')) return 'Thông báo';
    if (path.startsWith('/staffing/projects')) return 'Dự án nội bộ';
    if (path.startsWith('/staffing/dashboard')) return 'Tổng quan phân bổ nhân sự';
    if (path.startsWith('/staffing/proposals')) return 'Đề xuất nhân sự';
    if (path.startsWith('/staffing/my-proposals')) return 'Đề xuất của tôi';
    if (path.startsWith('/staffing/assignments')) return 'Phân công nhân sự';
    if (path.startsWith('/staffing/me')) return 'Phân công của tôi';
    if (path.startsWith('/skill-matrix')) return 'Ma trận kỹ năng';
    if (path.startsWith('/people-search')) return 'Tìm kiếm nhân sự';
    if (path.startsWith('/approvals')) return this.auth.user()?.role === 'MANAGER' ? 'Đánh giá kỹ năng' : 'Xét duyệt kỹ năng';
    if (path.startsWith('/career-coach')) return 'Career Coach';
    if (path.startsWith('/roadmap')) return 'Lộ trình phát triển';
    if (path.startsWith('/positions')) return this.auth.user()?.role === 'HR' ? 'Khung năng lực' : 'Skill Gap';
    if (path.startsWith('/skills')) return 'Danh mục kỹ năng';
    if (path.startsWith('/evidence')) return 'Chứng chỉ và minh chứng';
    if (path.startsWith('/projects')) return 'Lịch sử dự án';
    if (path.startsWith('/job-recommendations')) return 'Gợi ý vị trí công việc';
    if (path.startsWith('/my-skills')) return 'Kỹ năng của tôi';
    if (path.startsWith('/profile')) return 'Hồ sơ và cài đặt';
    return 'Tổng quan';
  }
}
