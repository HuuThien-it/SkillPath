import { HttpClient } from '@angular/common/http';
import { DepartmentCompetenciesComponent, DepartmentCompetency } from '../admin/department-competencies.component';
import { Component, inject, input, OnInit, signal } from '@angular/core';

interface Count { label: string; count: number; }

@Component({
  selector: 'app-competency-dashboard',
  imports: [DepartmentCompetenciesComponent],
  template: `
    <h1>Dashboard năng lực</h1>
    <p>{{ manager() ? 'Nhân viên được phân công trực tiếp cho bạn.' : 'Tổng hợp năng lực nhân viên toàn hệ thống.' }}</p>
    <button type="button" (click)="load()" [disabled]="loading()">Tải lại</button>
    @if (loading()) { <p role="status">Đang tải thống kê…</p> }
    @else if (error()) { <p role="alert">Không thể tải thống kê. Hãy thử lại.</p> }
    @else if (count('employees') === 0) { <p>Chưa có nhân viên trong phạm vi thống kê.</p> }
    @else {
      <div class="grid">
        <section><h2>Nhân viên</h2><strong>{{ count('employees') }}</strong></section>
        <section><h2>Kỹ năng đã xác nhận</h2><strong>{{ count('confirmed') }}</strong></section>
        <section><h2>Đề xuất chờ xử lý</h2>
          <p>Manager: {{ count('pending:PENDING_MANAGER') }}</p><p>HR: {{ count('pending:APPROVED_MANAGER') }}</p>
        </section>
        <section><h2>Phân bố kỹ năng</h2>
          @for (category of categories; track category.key) {
            <label>{{ category.label }} · {{ count('category:' + category.key) }}
              <meter min="0" [max]="count('confirmed') || 1" [value]="count('category:' + category.key)"></meter>
            </label>
          }
        </section>
        <section><h2>Cấp độ đã xác nhận</h2>
          @for (level of levels; track level) {
            <label>Cấp {{ level }} · {{ count('level:' + level) }}
              <meter min="0" [max]="count('confirmed') || 1" [value]="count('level:' + level)"></meter>
            </label>
          }
        </section>
        <section><h2>Skill Gap theo vị trí mục tiêu đã lưu</h2>
          <p>Chưa đạt: {{ count('gap:missing') }}</p><p>Đã đạt: {{ count('gap:met') }}</p>
        </section>
        <section><h2>Career Roadmap</h2>
          <p>{{ count('roadmaps:complete') }}/{{ count('roadmaps') }} đã hoàn thành</p>
          <label>Tiến độ trung bình {{ count('roadmaps:progress') }}%
            <progress max="100" [value]="count('roadmaps:progress')"></progress>
          </label>
        </section>
      </div>
    }
    <app-department-competencies [rows]="departmentRows()" [loading]="departmentLoading()" [failed]="departmentFailed()" />
  `,
  styles: [`
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); gap: 1rem; margin-top: 1rem; }
    app-department-competencies { display: block; margin-top: 16px; }
    section { background: var(--sp-surface, white); padding: 1rem; border-radius: .75rem; min-width: 0; }
    h2 { font-size: 1rem; }
    strong { font-size: 1.75rem; }
    meter, progress { display: block; width: 100%; }
  `]
})
export class CompetencyDashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly manager = input(false);
  readonly data = signal<Record<string, number>>({});
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly departmentRows = signal<DepartmentCompetency[]>([]);
  readonly departmentLoading = signal(true);
  readonly departmentFailed = signal(false);
  readonly levels = [1, 2, 3, 4, 5];
  readonly categories = [{ key: 'TECHNICAL', label: 'Kỹ thuật' }, { key: 'SOFT', label: 'Kỹ năng mềm' }];

  ngOnInit(): void { this.load(); }
  count(label: string): number { return this.data()[label] ?? 0; }
  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.departmentLoading.set(true);
    this.departmentFailed.set(false);
    this.http.get<DepartmentCompetency[]>('/api/dashboard/competencies/departments').subscribe({
      next: rows => { this.departmentRows.set(rows); this.departmentLoading.set(false); },
      error: () => { this.departmentFailed.set(true); this.departmentLoading.set(false); }
    });
    this.http.get<Count[]>('/api/dashboard/competencies').subscribe({
      next: rows => {
        this.data.set(Object.fromEntries(rows.map(row => [row.label, row.count])));
        this.loading.set(false);
      },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }
}
