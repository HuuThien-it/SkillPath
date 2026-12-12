import { DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { ModalDirective } from '../../shared/modal.directive';
import { StaffingApi, staffingError } from './staffing-api.service';
import { ASSIGNMENT_STATUS, Assignment, AssignmentInput, Page, WORKLOAD_CONTEXT } from './staffing.models';
import { StaffingPager } from './staffing-widgets';

@Component({
  selector: 'sp-staffing-assignments',
  imports: [DatePipe, FormsModule, ModalDirective, StaffingPager],
  styleUrl: './staffing.css',
  template: `
    @if (!project()) {
      <header class="sp-page-header"><div><h1>{{ self ? 'Phân công của tôi' : 'Phân công nhân sự' }}</h1>
        <p>{{ self ? 'Vai trò và thời gian tham gia dự án nội bộ của bạn.' : 'Theo dõi phân công dự án trong phạm vi hiện tại.' }}</p>
      </div></header>
    }
    <section class="staffing-stack">
      <p class="staffing-muted">{{ workload }} Ngày kết thúc được tính vào khoảng phân bổ.</p>
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (busy()) { <p role="status">Đang tải phân công…</p> }
      @else if (error()) {
        <p role="alert">{{ error() }}</p><button type="button" class="sp-button" (click)="load(0)">Thử lại</button>
      } @else if (data(); as results) {
        <div class="staffing-grid">
          @for (entry of results.items; track entry.id) {
            <article class="sp-card staffing-card">
              <div class="staffing-heading">
                <h2>{{ self ? entry.projectName : entry.employeeName }}</h2>
                <span class="sp-status">{{ statuses[entry.status] }}</span>
              </div>
              <p>{{ entry.roleName }} @if (!self && !project()) { · {{ entry.projectName }} }</p>
              <dl class="staffing-meta">
                <div><dt>Thời gian phân công</dt>
                  <dd>{{ entry.startsOn | date:'dd/MM/yyyy' }} – {{ entry.endsOn | date:'dd/MM/yyyy' }}</dd></div>
                <div><dt>Tỷ lệ phân bổ</dt><dd>{{ entry.allocation }}%</dd></div>
                @if (entry.actualEnd) { <div><dt>Tham gia thực tế</dt><dd>{{ entry.actualStart | date:'dd/MM/yyyy' }} – {{ entry.actualEnd | date:'dd/MM/yyyy' }}</dd></div> }
              </dl>
              @if (hr && entry.status === 'ACTIVE') {
                <div class="staffing-actions">
                  <button type="button" class="sp-button" (click)="edit(entry, 'edit')">Sửa phân bổ</button>
                  <button type="button" class="sp-button" (click)="edit(entry, 'complete')">Hoàn thành</button>
                  <button type="button" class="sp-button sp-button--danger" (click)="cancel(entry)">Hủy phân công</button>
                </div>
              }
            </article>
          } @empty { <p class="sp-empty sp-card">Chưa có phân công trong phạm vi hiện tại.</p> }
        </div>
        <sp-staffing-pager [total]="results.total" [size]="results.size" [page]="results.page" (change)="load($event)" />
      }
      @if (editing(); as record) {
        <dialog class="sp-dialog staffing-dialog" spModal aria-labelledby="assignment-edit-title"
          (dismissed)="!saving() && editing.set(null)">
          <header><h2 id="assignment-edit-title">{{ mode === 'edit' ? 'Sửa phân bổ' : 'Hoàn thành phân công' }}</h2></header>
          <p>{{ record.employeeName }} · {{ record.roleName }}</p>
          @if (mutationError()) { <p role="alert">{{ mutationError() }}</p> }
          <form #form="ngForm" (ngSubmit)="save(record)">
            <fieldset class="sp-form-layout" [disabled]="saving()">
              <label class="sp-form-group">{{ mode === 'edit' ? 'Ngày bắt đầu' : 'Ngày tham gia thực tế' }}
                <input type="date" name="start" [(ngModel)]="draft.startsOn" [max]="mode === 'complete' ? today : ''" required>
              </label>
              <label class="sp-form-group">{{ mode === 'edit' ? 'Ngày kết thúc' : 'Ngày kết thúc thực tế' }}
                <input type="date" name="end" [(ngModel)]="draft.endsOn" [min]="draft.startsOn"
                  [max]="mode === 'complete' ? today : ''" required>
              </label>
              @if (mode === 'edit') {
                <label class="sp-form-group">Phân bổ (%)
                  <input type="number" name="allocation" [(ngModel)]="draft.allocation" min="1" max="100" step="1" required>
                </label>
              }
              <label class="sp-form-group">Ghi chú <textarea name="reason" [(ngModel)]="draft.reason" maxlength="600"></textarea></label>
            </fieldset>
            <footer>
              <button type="button" class="sp-button" [disabled]="saving()" (click)="editing.set(null)">Đóng</button>
              <button type="submit" class="sp-button sp-button--primary" [disabled]="saving() || form.invalid">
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
  private request = 0;

  ngOnInit() { this.load(0); }

  load(page: number) {
    const request = ++this.request;
    this.busy.set(true);
    this.error.set('');
    this.api.assignments(page, this.self, this.project()).subscribe({
      next: value => { if (request === this.request) { this.data.set(value); this.busy.set(false); } },
      error: err => { if (request === this.request) { this.error.set(staffingError(err)); this.busy.set(false); } }
    });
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

  save(record: Assignment) {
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
