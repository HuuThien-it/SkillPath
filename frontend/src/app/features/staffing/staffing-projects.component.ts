import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { IconComponent } from '../../shared/icon.component';
import { ProjectEditorComponent } from './project-editor.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { PROJECT_STATUS, Page, Project, ProjectStatus } from './staffing.models';
import { StaffingPager } from './staffing-widgets';

@Component({
  imports: [DatePipe, FormsModule, RouterLink, CoverageBarComponent, IconComponent, ProjectEditorComponent, StaffingPager],
  styleUrl: './staffing.css',
  template: `
    <header class="sp-page-header">
      <div><h1>Dự án nội bộ</h1><p>Nhu cầu nhân sự, vai trò và tiến độ phân công trong SkillPath.</p></div>
      @if (hr) {
        <button type="button" class="sp-button sp-button--primary" (click)="editing.set(true)">
          <sp-icon name="briefcase-business" /> Tạo dự án
        </button>
      }
    </header>
    <form class="sp-filters sp-card" (ngSubmit)="apply()">
      <label class="sp-form-group">Tên hoặc mã dự án
        <input name="search" [(ngModel)]="search" maxlength="150" placeholder="Tìm dự án">
      </label>
      <label class="sp-form-group">Trạng thái
        <select name="status" [(ngModel)]="status">
          <option value="">Tất cả trạng thái</option>
          @for (key of keys; track key) { <option [value]="key">{{ statuses[key] }}</option> }
        </select>
      </label>
      <button class="sp-button" type="submit"><sp-icon name="search" /> Lọc</button>
    </form>
    @if (busy()) { <p role="status">Đang tải dự án…</p> }
    @else if (error()) {
      <p role="alert">{{ error() }}</p><button class="sp-button" (click)="apply()">Thử lại</button>
    } @else if (data(); as results) {
      <div class="staffing-grid">
        @for (project of results.items; track project.id) {
          <article class="sp-card staffing-card staffing-card--project">
            <div class="staffing-heading"><span class="staffing-kicker">{{ project.code }}</span>
              <span class="sp-status">{{ statuses[project.status] }}</span></div>
            <h2><a [routerLink]="['/staffing/projects', project.id]">{{ project.name }}</a></h2>
            <p class="staffing-muted">{{ project.department ?? 'Chưa có phòng ban phụ trách' }}</p>
            <p>{{ project.startsOn | date:'dd/MM/yyyy' }} – {{ project.endsOn | date:'dd/MM/yyyy' }}</p>
            <div class="staffing-progress">
              <strong>{{ project.filled }}/{{ project.seats }} suất đã phân công</strong>
              <sp-coverage-bar [met]="project.filled" [total]="project.seats" />
            </div>
          </article>
        } @empty { <p class="sp-card sp-empty">Không có dự án phù hợp với bộ lọc.</p> }
      </div>
      <sp-staffing-pager [total]="results.total" [size]="results.size" [page]="results.page" (change)="load($event)" />
    }
    @if (editing()) {
      <sp-project-editor (dismissed)="editing.set(false)" (saved)="open($event)" />
    }
  `
})
export class StaffingProjectsComponent {
  private readonly api = inject(StaffingApi);
  private readonly router = inject(Router);
  readonly hr = inject(AuthService).user()?.role === 'HR';
  readonly statuses = PROJECT_STATUS;
  readonly keys = (Object.keys(PROJECT_STATUS) as ProjectStatus[]).filter(key => this.hr || key === 'OPEN' || key === 'IN_PROGRESS');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly editing = signal(false);
  readonly data = signal<Page<Project> | null>(null);
  private request = 0;
  search = '';
  status: ProjectStatus | '' = '';
  private filter = {search: this.search, status: this.status};

  ngOnInit() { this.load(0); }

  apply() {
    this.filter = {search: this.search, status: this.status};
    this.load(0);
  }

  load(page: number) {
    const request = ++this.request;
    this.busy.set(true);
    this.error.set('');
    this.api.projects(page, this.filter.search, this.filter.status).subscribe({
      next: value => { if (request === this.request) { this.data.set(value); this.busy.set(false); } },
      error: err => { if (request === this.request) { this.error.set(staffingError(err)); this.busy.set(false); } }
    });
  }

  open(project: Project) {
    this.editing.set(false);
    void this.router.navigate(['/staffing/projects', project.id]);
  }
}
