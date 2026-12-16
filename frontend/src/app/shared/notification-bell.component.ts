import { DatePipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, exhaustMap, merge, timer } from 'rxjs';
import { IconComponent } from './icon.component';
import { NotificationItem, NotificationsService } from './notifications.service';

@Component({
  selector: 'sp-notification-bell',
  imports: [DatePipe, IconComponent, RouterLink],
  styleUrl: './notification-bell.component.css',
  template: `
    <details #menu (toggle)="menu.open && load()">
      <summary #bell class="sp-icon-button" [attr.aria-label]="count() + ' thông báo chưa đọc'">
        <sp-icon name="bell" />
        @if (count()) { <span class="notification-badge sp-motion-unread">{{ count() > 99 ? '99+' : count() }}</span> }
      </summary>
      <section class="notification-panel sp-motion-popover" aria-label="Thông báo gần đây" [attr.aria-busy]="busy()">
        <header><strong>Thông báo</strong><a routerLink="/notifications" (click)="menu.open = false">Xem tất cả</a></header>
        @if (busy()) { <p role="status">Đang tải thông báo…</p> }
        @else if (error()) {
          <p role="alert">{{ error() }}</p>
          <button type="button" class="sp-button" (click)="load()">Thử lại</button>
        } @else {
          <ul>
            @for (item of items(); track item.id) {
              <li [class.unread]="!item.readAt">
                <button type="button" class="sp-button" (click)="open(item)">
                  <span>{{ item.title }}</span>
                  @if (!item.readAt) { <span class="sp-status">Chưa đọc</span> }
                  <small>{{ item.createdAt | date:'dd/MM HH:mm' }}</small>
                </button>
              </li>
            } @empty { <li>Chưa có thông báo.</li> }
          </ul>
        }
      </section>
    </details>
  `
})
export class NotificationBellComponent {
  private readonly api = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroy = inject(DestroyRef);
  private readonly menu = viewChild<ElementRef<HTMLDetailsElement>>('menu');
  private readonly bell = viewChild<ElementRef<HTMLElement>>('bell');
  private hasCount = false;
  private pulse?: Animation;
  readonly count = signal(0);
  readonly items = signal<NotificationItem[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');

  constructor() {
    merge(timer(0, 30_000), this.api.changed).pipe(
      exhaustMap(() => this.api.count().pipe(catchError(() => EMPTY))),
      takeUntilDestroyed(this.destroy)
    ).subscribe(value => {
      const increased = this.hasCount && value.count > this.count();
      this.hasCount = true;
      this.count.set(value.count);
      if (increased && typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const icon = this.host.nativeElement.querySelector('summary sp-icon');
        this.pulse?.cancel();
        this.pulse = icon?.animate([
          { transform: 'rotate(0deg)' }, { transform: 'rotate(12deg)' },
          { transform: 'rotate(-10deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0deg)' }
        ], { duration: 420, easing: 'ease-in-out' });
      }
    });
    this.destroy.onDestroy(() => this.pulse?.cancel());
  }

  @HostListener('document:pointerdown', ['$event'])
  outside(event: PointerEvent) {
    if (event.target instanceof Node && !this.host.nativeElement.contains(event.target)) this.close();
  }

  @HostListener('keydown.escape', ['$event'])
  escape(event: Event) {
    if (!this.menu()?.nativeElement.open) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
    this.bell()?.nativeElement.focus();
  }

  load() {
    if (this.busy()) return;
    this.error.set('');
    this.busy.set(true);
    this.api.list(0, 5).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: page => { this.items.set(page.items); this.busy.set(false); },
      error: () => { this.error.set('Không thể tải thông báo.'); this.busy.set(false); }
    });
  }

  open(item: NotificationItem) {
    if (item.readAt) {
      this.go(item);
      return;
    }
    this.api.read(item.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => this.go(item),
      error: () => this.error.set('Thông báo không còn khả dụng. Tải lại danh sách để kiểm tra.')
    });
  }

  private go(item: NotificationItem) {
    this.close();
    void this.router.navigateByUrl(item.path);
  }

  private close() {
    const menu = this.menu()?.nativeElement;
    if (menu) menu.open = false;
  }
}
