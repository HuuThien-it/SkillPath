import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { ModalDirective } from '../../shared/modal.directive';
import { StaffingApi, staffingError } from './staffing-api.service';
import { ASSIGNMENT_STATUS, Assignment, AssignmentFilterOptions, AssignmentFilters, AssignmentInput, Page, WORKLOAD_CONTEXT } from './staffing.models';
import { StaffingPager } from './staffing-widgets';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'sp-staffing-assignments',
  imports: [AvatarComponent, DatePipe, FormsModule, ModalDirective, StaffingPager],
  styleUrl: './staffing.css',
  template: `
    @if (!project()) {
      <header class="sp-page-header"><div><h1>{{ self ? 'Phân công của tôi' : 'Phân công nhân sự' }}</h1>
        <p>{{ self ? 'Vai trò và thời gian tham gia dự án nội bộ của bạn.' : 'Theo dõi phân công dự án trong phạm vi hiện tại.' }}</p>
      </div></header>
    }
    <section class="staffing-stack">
      @if (!self && !project()) {
        <form class="sp-card sp-filters" #filtersForm="ngForm" (ngSubmit)="applyFilters()">
          <label class="sp-form-group staffing-employee-search">Tìm nhân viên
            <input type="search" name="employee" [ngModel]="employee" (ngModelChange)="searchEmployee($event)"
              maxlength="150" placeholder="Họ tên hoặc tên đăng nhập">
          </label>
          <div class="staffing-actions">
            <button type="button" class="sp-button" [disabled]="!employee" (click)="clearEmployee()">Xóa tìm kiếm</button>
            <button type="button" class="sp-button" (click)="resetFilters()">Đặt lại bộ lọc</button>
          </div>
          <details class="staffing-assignment-filters">
            <summary>Bộ lọc nâng cao</summary>
            @if (optionsError()) {
              <p role="alert">{{ optionsError() }}</p>
              <button type="button" class="sp-button" (click)="loadFilterOptions()">Tải lại danh mục</button>
            }
            <div class="sp-form-layout">
              <label class="sp-form-group">Dự án
                <select name="projectId" [(ngModel)]="draftFilters.projectId" (ngModelChange)="draftFilters.roleId = null">
                  <option [ngValue]="null">Tất cả dự án</option>
                  @for (option of filterOptions()?.projects; track option.id) {
                    <option [ngValue]="option.id">{{ option.name }}</option>
                  }
                </select>
              </label>
              <label class="sp-form-group">Phòng ban
                <select name="departmentId" [(ngModel)]="draftFilters.departmentId">
                  <option [ngValue]="null">Tất cả phòng ban</option>
                  @for (option of filterOptions()?.departments; track option.id) {
                    <option [ngValue]="option.id">{{ option.name }}</option>
                  }
                </select>
              </label>
              <label class="sp-form-group">Vai trò dự án
                <select name="roleId" [(ngModel)]="draftFilters.roleId">
                  <option [ngValue]="null">Tất cả vai trò</option>
                  @for (option of roleOptions; track option.id) {
                    <option [ngValue]="option.id">{{ option.name }} · {{ projectName(option.projectId) }}</option>
                  }
                </select>
              </label>
              <label class="sp-form-group">Trạng thái
                <select name="status" aria-label="Trạng thái" [(ngModel)]="draftFilters.status">
                  <option value="">Tất cả trạng thái</option>
                  <option value="ACTIVE">{{ statuses.ACTIVE }}</option>
                  <option value="COMPLETED">{{ statuses.COMPLETED }}</option>
                  <option value="CANCELLED">{{ statuses.CANCELLED }}</option>
                </select>
              </label>
              <label class="sp-form-group">Từ ngày
                <input type="date" name="from" [(ngModel)]="draftFilters.from">
              </label>
              <label class="sp-form-group">Đến ngày
                <input type="date" name="to" [(ngModel)]="draftFilters.to">
              </label>
              <label class="sp-form-group">Tỷ lệ phân bổ tối thiểu (%)
                <input type="number" name="minAllocation" [(ngModel)]="draftFilters.minAllocation" min="1" max="100" step="1">
              </label>
              <label class="sp-form-group">Tỷ lệ phân bổ tối đa (%)
                <input type="number" name="maxAllocation" [(ngModel)]="draftFilters.maxAllocation" min="1" max="100" step="1">
              </label>
              <label class="sp-form-group">Ngày tính tổng phân bổ
                <input type="date" name="workloadOn" [(ngModel)]="draftFilters.workloadOn">
              </label>
              <label class="sp-form-group">Tổng phân bổ tối thiểu (%)
                <input type="number" name="minWorkload" [(ngModel)]="draftFilters.minWorkload" min="0" max="100" step="1">
              </label>
              <label class="sp-form-group">Tổng phân bổ tối đa (%)
                <input type="number" name="maxWorkload" [(ngModel)]="draftFilters.maxWorkload" min="0" max="100" step="1">
              </label>
            </div>
            <p class="staffing-muted">Tổng phân bổ là tổng tỷ lệ của các phân công đang hiệu lực vào ngày đã chọn.</p>
            @if (filterError()) { <p role="alert">{{ filterError() }}</p> }
            <button type="submit" class="sp-button sp-button--primary" [disabled]="filtersForm.invalid">Áp dụng bộ lọc</button>
          </details>
        </form>
      }
      <p class="staffing-muted">{{ workload }} Ngày kết thúc được tính vào khoảng phân bổ.</p>
      @if (focusId(); as id) {
        <p>Phân công #{{ id }} <button type="button" class="sp-button" (click)="clearFocus()">Xem tất cả</button></p>
      }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (busy()) { <p role="status">Đang tải phân công…</p> }
      @else if (error()) {
        <p role="alert">{{ error() }}</p><button type="button" class="sp-button" (click)="load(0)">Thử lại</button>
      } @else if (data(); as results) {
        <p role="status">{{ results.total }} kết quả</p>
        <div class="staffing-grid">
          @for (entry of results.items; track entry.id) {
            <article class="sp-card staffing-card">
              <div class="staffing-heading">
                <h2 class="sp-person">@if (!self) { <sp-avatar [userId]="entry.employeeId" [name]="entry.employeeName" /> }{{ self ? entry.projectName : entry.employeeName }}</h2>
                <span class="sp-status">{{ statuses[entry.status] }}</span>
              </div>
              <p>{{ entry.roleName }} @if (!self && !project()) { · {{ entry.projectName }} }</p>
              <dl class="staffing-meta">
                <div><dt>Thời gian phân công</dt>
                  <dd>{{ entry.startsOn | date:'dd.MM.yyyy' }} – {{ entry.endsOn | date:'dd.MM.yyyy' }}</dd></div>
                <div><dt>Tỷ lệ phân bổ</dt><dd>{{ entry.allocation }}%</dd></div>
                @if (entry.actualEnd) { <div><dt>Tham gia thực tế</dt><dd>{{ entry.actualStart | date:'dd.MM.yyyy' }} – {{ entry.actualEnd | date:'dd.MM.yyyy' }}</dd></div> }
              </dl>
              @if (hr && entry.status === 'ACTIVE') {
                @if (!entry.employeeActive) {
                  <p>Tài khoản Employee đang bị khóa. HR có thể giảm tỷ lệ, thu hẹp khoảng ngày, hoàn thành hoặc hủy phân công.</p>
                }
                <div class="staffing-actions">
                  @if (entry.employeeActive || entry.allocation > 1 || entry.startsOn < entry.endsOn) {
                    <button type="button" class="sp-button" (click)="edit(entry, 'edit')">{{ entry.employeeActive ? 'Sửa phân bổ' : 'Giảm phân bổ hoặc thu hẹp ngày' }}</button>
                  }
                  <button type="button" class="sp-button" (click)="edit(entry, 'complete')">Hoàn thành</button>
                  <button type="button" class="sp-button sp-button--danger" (click)="cancel(entry)">Hủy phân công</button>
                </div>
              }
            </article>
          } @empty { <p class="sp-empty sp-card">Không tìm thấy phân công phù hợp.</p> }
        </div>
        <sp-staffing-pager [total]="results.total" [size]="results.size" [page]="results.page" (change)="load($event)" />
      }
      @if (editing(); as record) {
        <dialog class="sp-dialog staffing-dialog" spModal aria-labelledby="assignment-edit-title"
          (dismissed)="!saving() && editing.set(null)">
          <header><h2 id="assignment-edit-title">{{ mode === 'edit' ? 'Sửa phân bổ' : 'Hoàn thành phân công' }}</h2></header>
          <p>{{ record.employeeName }} · {{ record.roleName }}</p>
          @if (mode === 'edit' && !record.employeeActive) {
            <p id="locked-assignment-limit">Tài khoản Employee đang bị khóa. Tỷ lệ tối đa là {{ record.allocation }}%. Ngày mới phải nằm trong khoảng phân công hiện tại.</p>
          }
          @if (mutationError()) { <p role="alert">{{ mutationError() }}</p> }
          <form #form="ngForm" (ngSubmit)="save(record)">
            <fieldset class="sp-form-layout" [disabled]="saving()">
              <label class="sp-form-group">{{ mode === 'edit' ? 'Ngày bắt đầu' : 'Ngày tham gia thực tế' }}
                <input type="date" name="start" [(ngModel)]="draft.startsOn"
                  [min]="mode === 'edit' && !record.employeeActive ? record.startsOn : ''"
                  [max]="mode === 'complete' ? today : !record.employeeActive ? record.endsOn : ''"
                  [attr.aria-describedby]="mode === 'edit' && !record.employeeActive ? 'locked-assignment-limit' : null" required>
              </label>
              <label class="sp-form-group">{{ mode === 'edit' ? 'Ngày kết thúc' : 'Ngày kết thúc thực tế' }}
                <input type="date" name="end" [(ngModel)]="draft.endsOn" [min]="draft.startsOn"
                  [max]="mode === 'complete' ? today : !record.employeeActive ? record.endsOn : ''"
                  [attr.aria-describedby]="mode === 'edit' && !record.employeeActive ? 'locked-assignment-limit' : null" required>
              </label>
              @if (mode === 'edit') {
                <label class="sp-form-group">Phân bổ (%)
                  <input type="number" name="allocation" [(ngModel)]="draft.allocation" min="1" [max]="record.employeeActive ? 100 : record.allocation" step="1"
                    [attr.aria-describedby]="!record.employeeActive ? 'locked-assignment-limit' : null" required>
                </label>
              }
              <label class="sp-form-group">Ghi chú <textarea name="reason" [(ngModel)]="draft.reason" maxlength="600"></textarea></label>
            </fieldset>
            <footer>
              <button type="button" class="sp-button" [disabled]="saving()" (click)="editing.set(null)">Đóng</button>
              <button type="submit" class="sp-button sp-button--primary" [disabled]="saving() || form.invalid || exceedsLockedAssignment(record)">
                {{ mode === 'edit' ? 'Lưu phân công' : 'Xác nhận hoàn thành' }}
              </button>
            </footer>
          </form>
        </dialog>
      } @else if (mutationError()) { <p role="alert">{{ mutationError() }}</p> }
    </section>
  `
})
export class StaffingAssignmentsComponent {
  readonly project = input<number>();
  readonly changed = output<void>();
  private readonly api = inject(StaffingApi);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  readonly focusId = signal<number | undefined>(undefined);
  private readonly role = inject(AuthService).user()?.role;
  readonly self = this.role === 'EMPLOYEE';
  readonly hr = this.role === 'HR';
  readonly statuses = ASSIGNMENT_STATUS;
  readonly workload = WORKLOAD_CONTEXT;
  readonly today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date());
  readonly data = signal<Page<Assignment> | null>(null);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly mutationError = signal('');
  readonly editing = signal<Assignment | null>(null);
  mode: 'edit' | 'complete' = 'edit';
  draft: AssignmentInput = {startsOn: '', endsOn: '', allocation: 100, reason: ''};
  readonly filterOptions = signal<AssignmentFilterOptions | null>(null);
  readonly optionsError = signal('');
  readonly filterError = signal('');
  employee = '';
  draftFilters: AssignmentFilters = this.emptyFilters();
  private filters: AssignmentFilters = {};
  private request?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.searchTimer));
  }

  ngOnInit() {
    if (!this.self && !this.project()) this.loadFilterOptions();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const id = Number(params.get('assignmentId'));
      this.focusId.set(!this.project() && Number.isSafeInteger(id) && id > 0 ? id : undefined);
      this.load(0);
    });
  }

  clearFocus() {
    this.focusId.set(undefined);
    this.load(0);
  }

  get roleOptions() {
    return this.filterOptions()?.roles.filter(role => !this.draftFilters.projectId
      || role.projectId === this.draftFilters.projectId) ?? [];
  }

  projectName(id: number) {
    return this.filterOptions()?.projects.find(project => project.id === id)?.name;
  }

  loadFilterOptions() {
    this.optionsError.set('');
    this.api.assignmentFilterOptions().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: options => this.filterOptions.set(options),
      error: err => this.optionsError.set(staffingError(err))
    });
  }

  searchEmployee(value: string) {
    this.employee = value;
    this.request?.unsubscribe();
    clearTimeout(this.searchTimer);
    this.busy.set(true);
    this.searchTimer = setTimeout(() => this.load(0), 300);
  }

  clearEmployee() {
    this.employee = '';
    this.load(0);
  }

  applyFilters() {
    const filters = this.draftFilters;
    this.filterError.set('');
    if ((filters.from && filters.to && filters.from > filters.to)
      || (filters.minAllocation != null && filters.maxAllocation != null && filters.minAllocation > filters.maxAllocation)
      || (filters.minWorkload != null && filters.maxWorkload != null && filters.minWorkload > filters.maxWorkload)) {
      this.filterError.set('Giá trị bắt đầu phải nhỏ hơn hoặc bằng giá trị kết thúc.');
      return;
    }
    if ((filters.minWorkload != null || filters.maxWorkload != null) && !filters.workloadOn) {
      this.filterError.set('Chọn ngày tính tổng phân bổ.');
      return;
    }
    this.filters = {...filters};
    this.load(0);
  }

  resetFilters() {
    this.draftFilters = this.emptyFilters();
    this.filters = {};
    this.filterError.set('');
    this.clearEmployee();
  }

  load(page: number) {
    clearTimeout(this.searchTimer);
    this.request?.unsubscribe();
    this.busy.set(true);
    this.error.set('');
    const filters = {...this.filters, employee: this.employee.trim(), assignmentId: this.focusId()};
    this.request = this.api.assignments(page, this.self, this.project(), filters)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: value => {
          const lastPage = Math.max(0, Math.ceil(value.total / value.size) - 1);
          if (page > lastPage) {
            this.load(lastPage);
            return;
          }
          this.data.set(value);
          this.busy.set(false);
        },
        error: err => { this.error.set(staffingError(err)); this.busy.set(false); }
      });
  }

  private emptyFilters(): AssignmentFilters {
    return {projectId: null, departmentId: null, roleId: null, status: ''};
  }

  edit(record: Assignment, mode: 'edit' | 'complete') {
    this.mutationError.set('');
    this.notice.set('');
    this.mode = mode;
    this.draft = {startsOn: record.startsOn, endsOn: mode === 'complete' && record.endsOn > this.today ? this.today : record.endsOn,
      allocation: record.allocation, version: record.version, reason: ''};
    this.editing.set(record);
  }

  async cancel(record: Assignment) {
    if (this.saving() || !await this.confirm.ask({title: 'Hủy phân công?',
      message: 'Suất và thời gian phân bổ sẽ được giải phóng. Quyết định vẫn được lưu trong nhật ký.',
      confirmLabel: 'Hủy phân công', danger: true})) return;
    this.startMutation();
    this.api.finishAssignment(record.id, 'CANCELLED', record.version, null, null, '').subscribe({
      next: () => this.mutated('Đã hủy phân công.'), error: err => this.failed(err)
    });
  }

  exceedsLockedAssignment(record: Assignment): boolean {
    return this.mode === 'edit' && !record.employeeActive && (this.draft.allocation > record.allocation
      || this.draft.startsOn < record.startsOn || this.draft.endsOn > record.endsOn
      || this.draft.endsOn < this.draft.startsOn);
  }

  save(record: Assignment) {
    if (this.exceedsLockedAssignment(record)) return;
    this.startMutation();
    const action = this.mode === 'edit' ? this.api.updateAssignment(record.id, this.draft)
      : this.api.finishAssignment(record.id, 'COMPLETED', record.version, this.draft.startsOn, this.draft.endsOn, this.draft.reason);
    action.subscribe({next: () => this.mutated('Đã cập nhật phân công.'), error: err => this.failed(err)});
  }

  private startMutation() {
    this.saving.set(true);
    this.mutationError.set('');
    this.notice.set('');
  }

  private mutated(message: string) {
    this.saving.set(false);
    this.editing.set(null);
    this.notice.set(message);
    this.changed.emit();
    this.load(this.data()?.page ?? 0);
  }

  private failed(error: unknown) {
    this.saving.set(false);
    this.mutationError.set(staffingError(error));
  }
}
