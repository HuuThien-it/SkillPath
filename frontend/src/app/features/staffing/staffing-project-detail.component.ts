import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { CoverageBarComponent } from '../../shared/coverage-bar.component';
import { ModalDirective } from '../../shared/modal.directive';
import { ProjectEditorComponent } from './project-editor.component';
import { RoleEditorComponent } from './role-editor.component';
import { StaffingAssignmentsComponent } from './staffing-assignments.component';
import { AdvancedBreakdown } from './staffing-advanced-breakdown.component';
import { StaffingCandidatesComponent } from './staffing-candidates.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { AssignmentEvent, DetailedMatch, Match, Page, PROJECT_STATUS, ProjectDetails, ProjectStatus, RoleDetails } from './staffing.models';
import { StaffingMatch, StaffingPager } from './staffing-widgets';

type Tab = 'overview' | 'roles' | 'candidates' | 'assignments' | 'history';

@Component({
  imports: [DatePipe, RouterLink, FormsModule, CoverageBarComponent,
    ModalDirective, ProjectEditorComponent, RoleEditorComponent, StaffingAssignmentsComponent, StaffingCandidatesComponent,
    StaffingPager, StaffingMatch, AdvancedBreakdown],
  styleUrl: './staffing.css',
  templateUrl: './staffing-project-detail.component.html'
})
export class StaffingProjectDetailComponent {
  private readonly api = inject(StaffingApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private readonly confirm = inject(ConfirmDialogService);
  private readonly actor = inject(AuthService).user()?.role;
  readonly hr = this.actor === 'HR';
  readonly self = this.actor === 'EMPLOYEE';
  readonly statuses = PROJECT_STATUS;
  readonly labels: Record<AssignmentEvent['action'], string> = {
    ASSIGNED: 'Xác nhận phân công', UPDATED: 'Cập nhật phân công', COMPLETED: 'Hoàn thành', CANCELLED: 'Hủy phân công'
  };
  readonly tabs: {id: Tab; label: string}[] = [
    {id: 'overview', label: 'Tổng quan'}, {id: 'roles', label: 'Nhu cầu nhân sự'},
    {id: 'candidates', label: this.self ? 'Mức phù hợp của tôi' : 'Ứng viên'},
    ...(!this.self ? [{id: 'assignments' as const, label: 'Phân công'}] : []),
    ...(this.hr ? [{id: 'history' as const, label: 'Lịch sử'}] : [])
  ];
  readonly tab = signal<Tab>('overview');
  readonly data = signal<ProjectDetails | null>(null);
  readonly selectedRole = signal<number | null>(null);
  readonly role = computed(() => this.data()?.roles.find(item => item.role.id === this.selectedRole())?.role);
  readonly history = signal<Page<AssignmentEvent> | null>(null);
  readonly historyLoading = signal(false);
  readonly historyError = signal('');
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly operationError = signal('');
  readonly notice = signal('');
  readonly editingProject = signal(false);
  readonly editingRole = signal<RoleDetails | true | null>(null);
  readonly completing = signal(false);
  readonly today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date());
  actualEnd = this.today;
  reason = '';
  private id = 0;
  private request = 0;
  private historyRequest = 0;

  ngOnInit() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params => {
      this.id = Number(params.get('id'));
      this.tab.set('overview');
      this.data.set(null);
      this.selectedRole.set(null);
      this.load();
    });
  }

  editable(status: ProjectStatus) { return this.hr && status !== 'COMPLETED' && status !== 'CANCELLED'; }
  recruiting(status: ProjectStatus) { return status === 'OPEN' || status === 'IN_PROGRESS'; }

  load() {
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    this.api.project(this.id).subscribe({
      next: value => {
        if (request !== this.request) return;
        this.data.set(value);
        if (!value.roles.some(item => item.role.id === this.selectedRole())) {
          this.selectedRole.set(value.roles[0]?.role.id ?? null);
        }
        this.loading.set(false);
      },
      error: err => { if (request === this.request) { this.error.set(staffingError(err)); this.loading.set(false); } }
    });
  }

  show(tab: Tab, roleId?: number) {
    if (roleId) this.selectedRole.set(roleId);
    this.tab.set(tab);
    if (tab === 'history') this.loadHistory(0);
  }

  loadHistory(page: number) {
    const request = ++this.historyRequest;
    this.historyLoading.set(true);
    this.historyError.set('');
    this.api.history(this.id, page).subscribe({
      next: value => { if (request === this.historyRequest) { this.history.set(value); this.historyLoading.set(false); } },
      error: err => { if (request === this.historyRequest) { this.historyError.set(staffingError(err)); this.historyLoading.set(false); } }
    });
  }

  roleSaved(row: RoleDetails) {
    this.editingRole.set(null);
    this.selectedRole.set(row.role.id);
    this.notice.set(row.assignmentsBelowRequirements ?
      'Đã lưu vai trò. Có ' + row.assignmentsBelowRequirements + ' phân công đang thiếu yêu cầu kỹ năng.' : 'Đã lưu vai trò.');
    this.load();
  }

  async requestStatus(status: ProjectStatus) {
    this.operationError.set('');
    if (status === 'COMPLETED') {
      this.actualEnd = this.today;
      this.reason = '';
      this.completing.set(true);
      return;
    }
    if (status === 'CANCELLED' && !await this.confirm.ask({title: 'Hủy dự án?',
      message: 'Các phân công còn hiệu lực sẽ bị hủy và được ghi vào nhật ký.',
      confirmLabel: 'Hủy dự án', danger: true})) return;
    this.changeStatus(status);
  }

  changeStatus(status: ProjectStatus) {
    const project = this.data()?.project;
    if (!project || this.saving()) return;
    this.saving.set(true);
    this.operationError.set('');
    this.api.transition(project.id, status, project.version, status === 'COMPLETED' ? this.actualEnd : null,
      status === 'COMPLETED' ? this.reason : '').subscribe({
      next: () => {
        this.saving.set(false);
        this.completing.set(false);
        this.notice.set('Đã cập nhật trạng thái dự án.');
        this.load();
      },
      error: err => { this.saving.set(false); this.operationError.set(staffingError(err)); }
    });
  }

  matchingSnapshot(event: AssignmentEvent): (Match & {advanced?: DetailedMatch}) | null {
    return event.matching ? JSON.parse(event.matching) : null;
  }

  state(event: AssignmentEvent, side: 'beforeState' | 'afterState') {
    const value = event[side];
    return value ? JSON.parse(value) as {employeeName: string; roleName: string; allocation: number;
      startsOn: string; endsOn: string; status: string} : null;
  }
}
