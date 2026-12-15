import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { StaffingPager } from '../features/staffing/staffing-widgets';

const AREA_LABELS = {
  TRAINING: 'Đào tạo', STAFFING: 'Phân bổ nhân sự', SKILLS: 'Kỹ năng', EVIDENCE: 'Minh chứng',
  ASSESSMENT: 'Chu kỳ đánh giá', DEVELOPMENT: 'Phát triển năng lực', OPERATIONS: 'Vận hành', ONBOARDING: 'Tiếp nhận nhân viên'
} as const;

interface Work {
  id: number;
  area: keyof typeof AREA_LABELS;
  state: 'ACTION' | 'FOLLOW_UP';
  title: string;
  detail: string;
  path: string;
  occurredAt: string;
}

interface WorkPage {
  items: Work[];
  total: number;
  page: number;
  size: number;
  counts: {action: number; followUp: number};
}

interface MessagingHealth {
  enabled: boolean;
  pending: number;
  publishFailures: number;
  emailPending: number;
  deliveryFailures: number;
  oldestPendingSeconds: number;
}

@Component({
  selector: 'sp-work-center',
  imports: [DatePipe, FormsModule, RouterLink, StaffingPager],
  template: `
    <header class="sp-page-header"><div><h1>Trung tâm công việc</h1><p>Xử lý việc được giao và theo dõi tiến độ nghiệp vụ.</p></div></header>
    @if (admin) {
      <section class="sp-card work-card" aria-labelledby="messaging-title">
        <h2 id="messaging-title">Vận hành thông báo</h2>
        @if (messaging(); as stats) {
          <p>RabbitMQ {{ stats.enabled ? 'đã bật trong cấu hình' : 'đang tắt trong cấu hình' }}</p>
          <dl class="health-grid">
            <div><dt>Đang chờ giao</dt><dd>{{ stats.pending }}</dd></div>
            <div><dt>Lỗi phát tin</dt><dd>{{ stats.publishFailures }}</dd></div>
            <div><dt>Email đang chờ</dt><dd>{{ stats.emailPending }}</dd></div>
            <div><dt>Lượt giao cần đối soát</dt><dd>{{ stats.deliveryFailures }}</dd></div>
            <div><dt>Mục chờ lâu nhất (giây)</dt><dd>{{ stats.oldestPendingSeconds }}</dd></div>
          </dl>
        } @else if (healthError()) { <p role="alert">{{ healthError() }}</p> }
        @else { <p role="status">Đang tải chỉ số…</p> }
        <button type="button" class="sp-button" (click)="loadHealth()">Làm mới chỉ số</button>
      </section>
    }
    <section class="sp-card sp-filters" aria-label="Bộ lọc công việc">
      <button type="button" class="sp-button" [attr.aria-pressed]="state === ''"
        (click)="state = ''; load(0)">Tất cả</button>
      <button type="button" class="sp-button" [attr.aria-pressed]="state === 'ACTION'"
        (click)="state = 'ACTION'; load(0)">Cần xử lý {{ data()?.counts?.action ?? '' }}</button>
      <button type="button" class="sp-button" [attr.aria-pressed]="state === 'FOLLOW_UP'"
        (click)="state = 'FOLLOW_UP'; load(0)">Theo dõi {{ data()?.counts?.followUp ?? '' }}</button>
      <label class="sp-form-group">Nghiệp vụ
        <select [ngModel]="area" (ngModelChange)="area = $event; load(0)">
          <option value="">Tất cả nghiệp vụ</option>
          @for (item of areas; track item.key) { <option [value]="item.key">{{ item.label }}</option> }
        </select>
      </label>
    </section>
    @if (admin) {
      <form class="sp-card sp-filters work-card" (ngSubmit)="searchOnboarding()">
        <label class="sp-form-group">Tìm nhân viên cần tiếp nhận
          <input type="search" name="onboardingQuery" [(ngModel)]="query" maxlength="120" placeholder="Họ tên hoặc username">
        </label>
        <button type="submit" class="sp-button sp-button--primary">Tìm nhân viên</button>
      </form>
    }
    @if (busy()) { <p role="status">Đang tải công việc…</p> }
    @else if (error()) {
      <p role="alert">{{ error() }}</p>
      <button type="button" class="sp-button" (click)="load(0)">Thử lại</button>
    } @else if (data(); as result) {
      <p role="status">{{ result.total }} công việc</p>
      @for (item of result.items; track item.area + ':' + item.id + ':' + item.title) {
        <article class="sp-card work-card">
          <h2>{{ item.title }}</h2>
          <span class="sp-status" [class.sp-work-action]="item.state === 'ACTION'">{{ item.state === 'ACTION' ? 'Cần xử lý' : 'Theo dõi' }}</span>
          <p>{{ areaLabels[item.area] }} · {{ item.detail }}</p>
          <small>{{ item.occurredAt | date:'dd/MM/yyyy' }}</small>
          @if (item.path !== '/work-center') { <a class="sp-button" [routerLink]="path(item)" [queryParams]="params(item)">Mở nghiệp vụ</a> }
        </article>
      } @empty { <p class="sp-card sp-empty">Không có công việc phù hợp.</p> }
      <sp-staffing-pager [page]="result.page" [size]="result.size" [total]="result.total" (change)="load($event)" />
    }
  `,
  styles: [`
    .work-card { margin-block: .75rem; }
    .work-card a { margin-inline-start: .75rem; }
    .health-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .75rem; }
    .health-grid dd { margin-inline-start: 0; font-size: 1.5rem; font-weight: 650; }
  `]
})
export class WorkCenterComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private readonly role = inject(AuthService).user()?.role;
  readonly admin = this.role === 'ADMIN';
  readonly areaLabels = AREA_LABELS;
  readonly areas = this.validAreas().map(key => ({key, label: AREA_LABELS[key]}));
  readonly data = signal<WorkPage | null>(null);
  readonly messaging = signal<MessagingHealth | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly healthError = signal('');
  area = '';
  state = '';
  query = '';
  private appliedQuery = '';
  private request?: Subscription;
  private healthRequest?: Subscription;

  ngOnInit() {
    this.load(0);
    if (this.admin) this.loadHealth();
  }

  searchOnboarding() {
    this.appliedQuery = this.query.trim();
    this.area = this.appliedQuery ? 'ONBOARDING' : '';
    this.state = '';
    this.load(0);
  }

  load(page: number) {
    this.request?.unsubscribe();
    this.error.set('');
    this.busy.set(true);
    const params = {page, ...(this.area ? {area: this.area} : {}), ...(this.state ? {state: this.state} : {}),
      ...(this.admin && this.appliedQuery && this.area === 'ONBOARDING' ? {q: this.appliedQuery} : {})};
    this.request = this.http.get<WorkPage>('/api/work-center', {params}).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: result => { this.data.set(result); this.busy.set(false); },
      error: () => { this.error.set('Không thể tải công việc.'); this.busy.set(false); }
    });
  }

  loadHealth() {
    this.healthRequest?.unsubscribe();
    this.healthError.set('');
    this.healthRequest = this.http.get<MessagingHealth>('/api/work-center/messaging')
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: result => this.messaging.set(result),
        error: () => this.healthError.set('Không thể tải chỉ số thông báo.')
      });
  }

  path(work: Work): string { return work.path.split('?', 1)[0]; }

  params(work: Work): Record<string, string> {
    const values: Record<string, string> = {};
    new URLSearchParams(work.path.split('?')[1]).forEach((value, key) => { values[key] = value; });
    return values;
  }

  private validAreas(): Array<keyof typeof AREA_LABELS> {
    if (this.admin) return ['ONBOARDING', 'OPERATIONS'];
    if (this.role === 'EMPLOYEE') return ['EVIDENCE', 'STAFFING', 'DEVELOPMENT', 'TRAINING'];
    return ['STAFFING', 'SKILLS', 'EVIDENCE', 'ASSESSMENT', 'TRAINING'];
  }
}
