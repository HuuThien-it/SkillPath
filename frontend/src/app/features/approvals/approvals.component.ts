import { RouterLink as TrainingRouterLink } from '@angular/router';
import { ModalDirective } from '../../shared/modal.directive';
import { SkillService } from '../../core/services/skill.service';
import { EvidenceComponent } from '../evidence/evidence.component';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApprovalRequest } from '../../core/models/approval.model';
import { ApprovalService, ReviewEntry } from '../../core/services/approval.service';
import { AuthService } from '../../core/services/auth.service';
import { Department, HrApi, hrParams, proposalStatus } from '../hr/hr-api';
import { forkJoin, Observable } from 'rxjs';

import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [AvatarComponent, EvidenceComponent, CommonModule, FormsModule, ModalDirective, SkillTaxonomyComponent, TrainingRouterLink],
  templateUrl: './approvals.component.html',
  styleUrls: ['./approvals.component.css', '../hr/hr.css']
})
export class ApprovalsComponent implements OnInit {
  private readonly api = inject(ApprovalService);
  private readonly route = inject(ActivatedRoute);
  readonly auth = inject(AuthService);
  private readonly hrApi = inject(HrApi);
  private readonly skillService = inject(SkillService);
  readonly departments = signal<Department[]>([]);
  readonly skills = signal<{id: number; name: string}[]>([]);
  readonly filterError = signal('');
  readonly history = signal<Record<number, ReviewEntry[]>>({});
  readonly departmentByRequest = signal<Record<number, number | null>>({});
  readonly total = signal(0);
  readonly size = 20;
  readonly statusLabels = proposalStatus;
  readonly decisions: Record<string, string> = {
    APPROVED: 'Đã duyệt', CONFIRMED: 'Đã xác nhận', REJECTED: 'Đã từ chối',
    EVIDENCE_REQUESTED: 'Yêu cầu bổ sung', RESUBMITTED: 'Đã bổ sung minh chứng'
  };
  readonly statuses = Object.entries(proposalStatus);
  page = 0;
  employee = '';
  status: string | null = this.isManager ? 'PENDING_MANAGER' : 'APPROVED_MANAGER';
  skillId: number | null = null;
  departmentId: number | null = null;
  readonly focusId = signal<number | null>(null);
  private appliedFilters = hrParams({status: this.status});
  readonly pending = signal<ApprovalRequest[]>([]);
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selectedId = signal<number | null>(null);
  readonly selectedApprove = signal(true);
  readonly selectedEvidence = signal(false);
  evaluatedLevel = 1;
  comment = '';

  get isManager(): boolean { return this.auth.user()?.role === 'MANAGER'; }

  ngOnInit(): void {
    this.loadFilters();
    const id = Number(this.route.snapshot.queryParamMap.get('requestId'));
    if (Number.isSafeInteger(id) && id > 0) {
      this.focusId.set(id);
      this.status = null;
      this.applyFilters();
    } else {
      this.reload();
    }
  }

  loadFilters(): void {
    this.filterError.set('');
    if (this.isManager) {
      this.skillService.getSkills().subscribe({
        next: skills => this.skills.set(skills),
        error: () => this.filterError.set('Không thể tải bộ lọc kỹ năng.')
      });
      return;
    }
    forkJoin({departments: this.hrApi.departments(), skills: this.api.getHrSkills()}).subscribe({
      next: ({departments, skills}) => { this.departments.set(departments); this.skills.set(skills); },
      error: () => this.filterError.set('Không thể tải bộ lọc phòng ban và kỹ năng.')
    });
  }

  clearFocus(): void {
    this.focusId.set(null);
    this.status = this.isManager ? 'PENDING_MANAGER' : 'APPROVED_MANAGER';
    this.applyFilters();
  }

  applyFilters(): void {
    this.appliedFilters = hrParams({
      requestId: this.focusId(), status: this.status, departmentId: this.departmentId, skillId: this.skillId, employee: this.employee.trim()
    });
    this.reload(0);
  }

  departmentName(requestId: number): string {
    const id = this.departmentByRequest()[requestId];
    return id == null ? 'Chưa có phòng ban' : this.departments().find(d => d.id === id)?.name ?? 'Phòng ban #' + id;
  }

  reload(page = this.page): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.api.getQueue(this.appliedFilters.set('page', page).set('size', this.size), this.isManager).subscribe({
      next: ({items, total}) => {
        this.loading.set(false);
        if (!items.length && page > 0 && page * this.size >= total) {
          this.reload(Math.max(0, Math.ceil(total / this.size) - 1));
          return;
        }
        this.page = page;
        this.total.set(total);
        this.pending.set(items.map(item => item.proposal));
        this.departmentByRequest.set(Object.fromEntries(items.map(item => [item.proposal.id, item.departmentId])));
        this.history.set(Object.fromEntries(items.map(item => [item.proposal.id, item.history])));
      },
      error: () => {
        this.pending.set([]);
        this.total.set(0);
        this.error.set('Không thể tải danh sách đề xuất.');
        this.loading.set(false);
      }
    });
  }

  choose(request: ApprovalRequest, approve: boolean, evidence = false): void {
    this.selectedId.set(request.id);
    this.selectedApprove.set(approve);
    this.selectedEvidence.set(evidence);
    this.evaluatedLevel = request.selfLevel;
    this.comment = '';
    this.error.set('');
    this.notice.set('');
  }

  cancel(): void { this.selectedId.set(null); this.comment = ''; }

  submit(): void {
    const id = this.selectedId();
    if (id === null || this.submitting()) return;
    const approve = this.selectedApprove();
    const comment = this.comment.trim();
    if ((!approve || !this.isManager) && !comment) {
      this.error.set('Vui lòng nhập lý do xử lý đề xuất.');
      return;
    }
    if (this.isManager && approve && (this.evaluatedLevel < 1 || this.evaluatedLevel > 5)) {
      this.error.set('Cấp độ Manager đánh giá phải từ 1 đến 5.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const evidence = this.selectedEvidence();
    const request$: Observable<unknown> = evidence ? this.api.requestEvidence(id, comment) : this.isManager
      ? this.api.reviewByManager(id, { approve, evaluatedLevel: approve ? this.evaluatedLevel : null, comment })
      : this.api.reviewByHr(id, { confirm: approve, comment });
    request$.subscribe({
      next: () => {
        this.submitting.set(false);
        this.cancel();
        this.notice.set(evidence ? 'Đã yêu cầu nhân viên bổ sung minh chứng.' : this.isManager
          ? (approve ? 'Đã duyệt; yêu cầu được chuyển sang HR.' : 'Đã từ chối đề xuất.')
          : (approve ? 'Đã xác nhận và cập nhật hồ sơ năng lực nhân viên.' : 'Đã từ chối đề xuất.'));
        this.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.error.set(err.error?.message || err.error?.detail ||
          (err.status === 409 ? 'Đề xuất này đã được xử lý, hãy tải lại danh sách.' :
            `Không thể xử lý đề xuất (HTTP ${err.status}).`));
      }
    });
  }
}
