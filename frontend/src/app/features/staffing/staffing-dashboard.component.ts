import { DecimalPipe, registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { MetricComponent } from '../../shared/metric.component';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { Dashboard, WORKLOAD_CONTEXT } from './staffing.models';

registerLocaleData(localeVi);

@Component({
  imports: [DecimalPipe, RouterLink, MetricComponent, CoverageBarComponent],
  styleUrl: './staffing.css',
  template: `
    <header class="sp-page-header">
      <div><h1>Tổng quan phân bổ nhân sự</h1>
        <p>Nhu cầu và tiến độ phân công trong các dự án đang mở hoặc đang thực hiện.</p></div>
      @if (hr) { <a class="sp-button sp-button--primary" routerLink="/staffing/projects">Quản lý dự án</a> }
    </header>
    @if (error()) { <p role="alert">{{ error() }}</p><button class="sp-button" (click)="load()">Thử lại</button> }
    @else if (data(); as report) {
      <div class="staffing-stack">
        <dl class="sp-metrics">
          <div spMetric label="Dự án đang mở" [value]="report.open" icon="briefcase-business"></div>
          <div spMetric label="Đang thực hiện" [value]="report.inProgress" icon="clipboard-list"></div>
          <div spMetric label="Tổng số suất cần" [value]="report.seats" icon="users-round"></div>
          <div spMetric label="Đã phân công" [value]="report.filled" icon="contact"></div>
          <div spMetric label="Suất còn thiếu" [value]="report.remaining" icon="target"></div>
          <div spMetric label="Tỷ lệ đáp ứng" [value]="report.fulfillment === null ? '—' : (report.fulfillment | number:'1.0-2':'vi') + '%'"
            icon="chart-no-axes-combined" [detail]="report.filled + '/' + report.seats + ' suất'"></div>
        </dl>
        <div class="staffing-grid">
          <section class="sp-card staffing-card">
            <h2>Dự án thiếu nhân sự</h2>
            <ul class="staffing-chart-list">
              @for (row of report.atRisk; track row.id) {
                <li><span>@if (hr) { <a [routerLink]="['/staffing/projects', row.id]">{{ row.name }}</a> }
                  @else { {{ row.name }} } · <strong>{{ row.count }}</strong> suất thiếu</span></li>
              } @empty { <li class="sp-empty">Chưa ghi nhận dự án thiếu nhân sự.</li> }
            </ul>
          </section>
          <section class="sp-card staffing-card">
            <h2>Kỹ năng có nhu cầu cao</h2>
            <p class="staffing-muted">Số suất còn thiếu của các vai trò yêu cầu kỹ năng.</p>
            <ul class="staffing-chart-list">
              @for (row of report.inDemandSkills; track row.id) {
                <li><span>{{ row.name }} · <strong>{{ row.count }}</strong> suất</span></li>
              } @empty { <li class="sp-empty">Chưa có nhu cầu kỹ năng từ các suất còn thiếu.</li> }
            </ul>
          </section>
          @if (hr) {
            <section class="sp-card staffing-card">
              <h2>Phân bổ cao hôm nay</h2>
              <p class="staffing-muted">{{ workload }}</p>
              <ul class="staffing-chart-list">
                @for (row of report.highAllocation; track row.id) {
                  <li><span>{{ row.name }} · <strong>{{ row.count }}%</strong></span>
                    <sp-coverage-bar [met]="row.count" [total]="100" /></li>
                } @empty { <li class="sp-empty">Chưa có phân công hiệu lực hôm nay.</li> }
              </ul>
            </section>
          }
        </div>
      </div>
    } @else { <p role="status">Đang tải số liệu staffing…</p> }
  `
})
export class StaffingDashboardComponent {
  private readonly api = inject(StaffingApi);
  readonly hr = inject(AuthService).user()?.role === 'HR';
  readonly workload = WORKLOAD_CONTEXT;
  readonly data = signal<Dashboard | null>(null);
  readonly error = signal('');

  ngOnInit() { this.load(); }
  load() {
    this.error.set('');
    this.api.dashboard().subscribe({next: value => this.data.set(value), error: err => this.error.set(staffingError(err))});
  }
}
