import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { IconComponent } from './icon.component';
import { StaffingPager } from '../features/staffing/staffing-widgets';
import { NOTIFICATION_TYPES, NotificationItem, NotificationPage, NotificationsService } from './notifications.service';

@Component({
  selector: 'sp-notification-center',
  imports: [DatePipe, FormsModule, StaffingPager, IconComponent],
  template: `
    <header class="sp-page-header"><div><h1>Thông báo</h1></div></header>
    <section aria-label="Bộ lọc thông báo" class="sp-card sp-filters">
      <button type="button" class="sp-button" [attr.aria-pressed]="!unread" (click)="unread = false; load(0)">Tất cả</button>
      <button type="button" class="sp-button" [attr.aria-pressed]="unread" (click)="unread = true; load(0)">Chưa đọc</button>
      <label class="sp-form-group">Loại thông báo
        <select [ngModel]="kind" (ngModelChange)="kind = $event; load(0)">
          <option value="">Tất cả loại</option>
          @for (type of types; track type[0]) { <option [value]="type[0]">{{ type[1] }}</option> }
        </select>
      </label>
      <button type="button" class="sp-button" [disabled]="saving()" (click)="readAll()">Đánh dấu tất cả đã đọc</button>
    </section>
    @if (actionError()) { <p role="alert">{{ actionError() }}</p> }
    @if (busy()) { <p role="status">Đang tải thông báo…</p> }
    @else if (error()) {
      <p role="alert">{{ error() }}</p>
      <button type="button" class="sp-button" (click)="load(0)">Thử lại</button>
    } @else if (data(); as page) {
      <p role="status">{{ page.total }} thông báo</p>
      @for (item of page.items; track item.id) {
        <article class="sp-card sp-notification-item" [class.is-unread]="!item.readAt">
          <span class="sp-notification-symbol" aria-hidden="true"><sp-icon [name]="iconFor(item.kind)" /></span>
          <div>
            <h2>{{ item.title }}</h2>
            <div class="sp-person"><time [attr.datetime]="item.createdAt">{{ item.createdAt | date:'dd.MM.yyyy HH:mm' }}</time>
              @if (!item.readAt) { <span class="sp-status">Chưa đọc</span> }
            </div>
            <p>{{ item.body }}</p>
            <div class="sp-notification-actions">
              <button type="button" class="sp-button sp-button--primary" [disabled]="saving()" (click)="open(item)">Mở chi tiết</button>
              @if (!item.readAt) {
                <button type="button" class="sp-button" [disabled]="saving()" (click)="read(item, false)">Đánh dấu đã đọc</button>
              }
            </div>
          </div>
        </article>
      } @empty { <p class="sp-card sp-empty">Không có thông báo phù hợp.</p> }
      <sp-staffing-pager [page]="page.page" [size]="page.size" [total]="page.total" (change)="load($event)" />
    }
  `
})
export class NotificationCenterComponent {
  private readonly api = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private request?: Subscription;
  readonly types = NOTIFICATION_TYPES;
  readonly data = signal<NotificationPage | null>(null);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  unread = false;
  kind = '';

  ngOnInit() { this.load(0); }

  iconFor(kind: string): string {
    if (kind.startsWith('TRAIN_')) return 'graduation-cap';
    if (kind.startsWith('STAFF_')) return 'briefcase-business';
    if (kind.startsWith('CYCLE_')) return 'clipboard-list';
    if (kind.startsWith('ORG_')) return 'network';
    if (kind.startsWith('SECURITY_')) return 'shield-check';
    if (kind === 'POSITION_MATCH') return 'target';
    return 'clipboard-check';
  }

  load(page: number) {
    this.request?.unsubscribe();
    this.error.set('');
    this.busy.set(true);
    this.request = this.api.list(page, 20, this.unread, this.kind).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: result => {
        const last = Math.max(0, Math.ceil(result.total / result.size) - 1);
        if (page > last) { this.load(last); return; }
        this.data.set(result);
        this.busy.set(false);
      },
      error: () => { this.error.set('Không thể tải thông báo.'); this.busy.set(false); }
    });
  }

  open(item: NotificationItem) {
    if (item.readAt) void this.router.navigateByUrl(item.path);
    else this.read(item, true);
  }

  read(item: NotificationItem, open: boolean) {
    if (this.saving()) return;
    this.saving.set(true);
    this.actionError.set('');
    this.api.read(item.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.saving.set(false);
        if (open) void this.router.navigateByUrl(item.path);
        else this.load(this.data()?.page ?? 0);
      },
      error: () => {
        this.saving.set(false);
        this.actionError.set('Không thể cập nhật thông báo.');
      }
    });
  }

  readAll() {
    if (this.saving()) return;
    this.saving.set(true);
    this.actionError.set('');
    this.api.readAll().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => { this.saving.set(false); this.load(this.data()?.page ?? 0); },
      error: () => { this.saving.set(false); this.actionError.set('Không thể cập nhật thông báo.'); }
    });
  }
}
