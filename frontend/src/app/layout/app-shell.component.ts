import { CommonModule } from '@angular/common';
import { Component, OnDestroy, ViewEncapsulation, inject, signal } from '@angular/core';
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

  constructor() {
    this.navigationSubscription = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd)
    ).subscribe(event => this.pageTitle.set(this.titleFor(event.urlAfterRedirects)));
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  ngOnDestroy(): void { this.navigationSubscription.unsubscribe(); }

  private titleFor(path: string): string {
    if (path.startsWith('/admin/users')) return 'Quản lý tài khoản';
    if (path.startsWith('/approvals')) return 'Xét duyệt kỹ năng';
    if (path.startsWith('/skills')) return 'Danh mục kỹ năng';
    if (path.startsWith('/my-skills')) return 'Kỹ năng của tôi';
    return 'Tổng quan';
  }
}
