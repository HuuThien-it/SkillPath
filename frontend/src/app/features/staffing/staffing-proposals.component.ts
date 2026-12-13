import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ModalDirective } from '../../shared/modal.directive';
import { StaffingApi, staffingError } from './staffing-api.service';
import { AssignmentInput, Page, Proposal, ProposalDetails, ProposalEvent, ProposalStatus } from './staffing.models';
import { StaffingPager } from './staffing-widgets';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'sp-staffing-proposals',
  imports: [AvatarComponent, DatePipe, FormsModule, ModalDirective, RouterLink, StaffingPager],
  templateUrl: './staffing-proposals.component.html',
  styleUrl: './staffing.css'
})
export class StaffingProposalsComponent {
  private readonly api = inject(StaffingApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  readonly manager = inject(AuthService).user()?.role === 'MANAGER';
  readonly statuses: Record<ProposalStatus, string> = {
    PENDING: 'Chờ xử lý', UNDER_REVIEW: 'Đang cân nhắc', NOT_SELECTED: 'Không lựa chọn',
    ASSIGNED: 'Đã phân công', CLOSED: 'Đã đóng'
  };
  readonly choices = Object.keys(this.statuses) as ProposalStatus[];
  readonly closureReasons: Record<string, string> = {
    PROJECT_INACTIVE: 'Dự án đã kết thúc hoặc ngừng công bố',
    ROLE_NOT_RECRUITING: 'Vai trò ngừng tuyển',
    EMPLOYEE_INACTIVE: 'Tài khoản nhân viên không còn hiệu lực',
    MANAGER_SCOPE_REVOKED: 'Phạm vi quản lý đã thay đổi',
    ROLE_FULL: 'Vai trò đã đủ suất'
  };
  readonly data = signal<Page<ProposalDetails> | null>(null);
  readonly busy = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly mutationError = signal('');
  readonly history = signal<ProposalEvent[] | null>(null);
  readonly editing = signal<{proposal: Proposal; action: 'reject' | 'assign' | 'history'} | null>(null);
  search = '';
  status: ProposalStatus | '' = '';
  reason = '';
  draft: AssignmentInput = {startsOn: '', endsOn: '', allocation: 100, reason: ''};
  private applied = {search: '', status: '' as ProposalStatus | ''};
  private request?: Subscription;
  private historyRequest?: Subscription;

  readonly focusId = signal<number | undefined>(undefined);

  ngOnInit() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params => {
      const id = Number(params.get('proposalId'));
      this.focusId.set(Number.isSafeInteger(id) && id > 0 ? id : undefined);
      this.load(0);
    });
  }

  clearFocus() {
    this.focusId.set(undefined);
    this.load(0);
  }

  apply() {
    this.applied = {search: this.search.trim(), status: this.status};
    this.load(0);
  }

  load(page: number) {
    this.request?.unsubscribe();
    this.busy.set(true);
    this.error.set('');
    this.request = this.api.proposals(page, this.manager, this.applied.search, this.applied.status, this.focusId())
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: data => {
          const lastPage = Math.max(0, Math.ceil(data.total / data.size) - 1);
          if (page > lastPage) { this.load(lastPage); return; }
          this.data.set(data);
          this.busy.set(false);
        },
        error: err => {
          this.error.set(staffingError(err));
          this.busy.set(false);
        }
      });
  }

  open(proposal: Proposal, action: 'reject' | 'assign' | 'history') {
    this.historyRequest?.unsubscribe();
    this.history.set(null);
    this.reason = '';
    this.mutationError.set('');
    this.draft = {startsOn: proposal.startsOn, endsOn: proposal.endsOn, allocation: 100, reason: '', policyVersion: proposal.policyVersion};
    this.editing.set({proposal, action});
    if (action === 'history') {
      this.historyRequest = this.api.proposalHistory(proposal.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: events => this.history.set(events),
        error: err => this.mutationError.set(staffingError(err))
      });
    }
  }

  review(proposal: Proposal) {
    this.mutate(this.api.decideProposal(proposal, 'UNDER_REVIEW', ''), 'Đã chuyển sang đang cân nhắc.');
  }

  shortlist(proposal: Proposal) {
    this.mutate(this.api.shortlist(proposal.roleId, proposal.employeeId, !proposal.shortlisted),
      proposal.shortlisted ? 'Đã bỏ khỏi danh sách cân nhắc.' : 'Đã thêm vào danh sách cân nhắc.');
  }

  submit(proposal: Proposal, assign: boolean) {
    if (assign) {
      this.mutate(this.api.assignProposal(proposal, this.draft), 'Đã phân công nhân viên.');
    } else {
      this.mutate(this.api.decideProposal(proposal, 'NOT_SELECTED', this.reason), 'Đã ghi nhận không lựa chọn.');
    }
  }

  private mutate(request: Observable<unknown>, message: string) {
    if (this.saving()) return;
    this.saving.set(true);
    this.feedback.set('');
    this.mutationError.set('');
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.saving.set(false);
        this.feedback.set(message);
        this.editing.set(null);
        this.load(this.data()?.page ?? 0);
      },
      error: err => {
        this.saving.set(false);
        this.mutationError.set(staffingError(err));
      }
    });
  }
}
