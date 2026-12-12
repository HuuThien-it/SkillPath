import { EvidenceComponent } from '../evidence/evidence.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, of } from 'rxjs';
import { Skill } from '../../core/models/skill.model';
import { ConfirmedSkill, MySkillRequest, SkillRequestStatus } from '../../core/models/my-skill.model';
import { SkillService } from '../../core/services/skill.service';
import { MySkillService } from '../../core/services/my-skill.service';

import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';

@Component({
  selector: 'app-my-skills',
  standalone: true,
  imports: [EvidenceComponent, CommonModule, FormsModule, RouterLink, SkillTaxonomyComponent],
  templateUrl: './my-skills.component.html',
  styleUrl: './my-skills.component.css'
})
export class MySkillsComponent implements OnInit {
  private readonly skillsApi = inject(SkillService);
  private readonly mySkillApi = inject(MySkillService);
  private readonly proposalSkill = viewChild.required<ElementRef<HTMLSelectElement>>('proposalSkill');

  readonly skills = signal<Skill[]>([]);
  readonly confirmed = signal<ConfirmedSkill[]>([]);
  readonly requests = signal<MySkillRequest[]>([]);
  readonly managerAssigned = signal<boolean | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  readonly historyStatuses: SkillRequestStatus[] = ['PENDING_MANAGER', 'APPROVED_MANAGER', 'EVIDENCE_MANAGER', 'EVIDENCE_HR', 'REJECTED', 'CONFIRMED_HR'];
  confirmedQuery = '';
  category = '';
  historyQuery = '';
  private readonly route = inject(ActivatedRoute);
  historyStatus = this.route.snapshot.queryParamMap.get('status') ?? '';
  historyId = Number(this.route.snapshot.queryParamMap.get('requestId')) || 0;
  skillId: number | null = null;

  confirmedMatches(): ConfirmedSkill[] {
    const query = this.confirmedQuery.trim().toLocaleLowerCase('vi');
    return this.confirmed().filter(skill => (!this.category || skill.category === this.category)
      && (skill.skillName + ' ' + skill.skillCode).toLocaleLowerCase('vi').includes(query));
  }

  historyMatches(): MySkillRequest[] {
    const query = this.historyQuery.trim().toLocaleLowerCase('vi');
    return this.requests().filter(request => (!this.historyId || request.id === this.historyId)
      && (!this.historyStatus || request.status === this.historyStatus)
      && (request.skillName + ' ' + request.skillCode).toLocaleLowerCase('vi').includes(query));
  }

  decisionLabel(decision: string): string {
    const labels: Record<string, string> = { APPROVED: 'Đã duyệt', CONFIRMED: 'Đã xác nhận', REJECTED: 'Từ chối',
      EVIDENCE_REQUESTED: 'Yêu cầu bổ sung', RESUBMITTED: 'Đã gửi lại minh chứng' };
    return labels[decision] ?? decision;
  }
  selfLevel = 1;
  experience = '';
  evidenceUrl = '';

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      skills: this.skillsApi.getSkills(),
      confirmed: this.mySkillApi.getConfirmedSkills(),
      requests: this.mySkillApi.getRequests(),
      readiness: this.mySkillApi.reviewReadiness().pipe(catchError(() => of(null)))
    }).subscribe({
      next: data => {
        this.skills.set(data.skills);
        this.confirmed.set(data.confirmed);
        this.requests.set(data.requests);
        this.managerAssigned.set(data.readiness?.managerAssigned ?? null);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Không thể tải hồ sơ kỹ năng. Kiểm tra Spring Boot và tài khoản đăng nhập.');
        this.loading.set(false);
      }
    });
  }

  submit(): void {
    this.error.set('');
    this.success.set('');
    if (!this.skillId || this.selfLevel < 1 || this.selfLevel > 5) {
      this.error.set('Vui lòng chọn kỹ năng và cấp độ từ 1 đến 5.');
      return;
    }
    if (this.experience.length > 500 || this.evidenceUrl.length > 500) {
      this.error.set('Mô tả và liên kết minh chứng không được quá 500 ký tự.');
      return;
    }
    const evidence = this.evidenceUrl.trim();
    if (evidence && !/^https?:\/\//i.test(evidence)) {
      this.error.set('Liên kết minh chứng phải bắt đầu bằng https:// hoặc http://.');
      return;
    }
    this.saving.set(true);
    this.mySkillApi.createRequest({
      skillId: this.skillId,
      selfLevel: this.selfLevel,
      experience: this.experience.trim(),
      evidenceUrl: evidence
    }).subscribe({
      next: newRequest => {
        this.requests.update(current => [newRequest, ...current]);
        this.skillId = null;
        this.selfLevel = 1;
        this.experience = '';
        this.evidenceUrl = '';
        this.success.set('Đề xuất đã được lưu và đang chờ Manager xét duyệt.');
        this.saving.set(false);
      },
      error: (response: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(response.status === 409
          ? 'Kỹ năng này đã có đề xuất đang chờ duyệt. Không thể gửi trùng.'
          : response.error?.message || 'Không thể gửi đề xuất. Vui lòng kiểm tra lại.');
      }
    });
  }

  editRejected(request: MySkillRequest): void {
    if (request.status !== 'REJECTED' || this.saving()) return;
    if (!this.skills().some(skill => skill.id === request.skillId)) {
      this.error.set('Kỹ năng này đã ngừng hoạt động.');
      return;
    }
    this.skillId = request.skillId;
    this.selfLevel = request.selfLevel;
    this.experience = request.experience ?? '';
    this.evidenceUrl = request.evidenceUrl ?? '';
    this.error.set('');
    this.success.set('');
    this.proposalSkill().nativeElement.focus();
  }

  needsEvidence(status: SkillRequestStatus): boolean {
    return status === 'EVIDENCE_MANAGER' || status === 'EVIDENCE_HR';
  }

  resubmit(id: number): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.mySkillApi.resubmit(id).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set('Đã gửi lại minh chứng cho người xét duyệt.');
        this.reload();
      },
      error: (response: HttpErrorResponse) => {
        this.saving.set(false);
        this.error.set(response.error?.detail || response.error?.message || 'Không thể gửi lại minh chứng.');
      }
    });
  }

  statusLabel(status: SkillRequestStatus): string {
    switch (status) {
      case 'PENDING_MANAGER': return 'Chờ Manager duyệt';
      case 'APPROVED_MANAGER': return 'Chờ HR xác nhận';
      case 'EVIDENCE_MANAGER': return 'Manager yêu cầu bổ sung';
      case 'EVIDENCE_HR': return 'HR yêu cầu bổ sung';
      case 'REJECTED': return 'Bị từ chối';
      case 'CONFIRMED_HR': return 'HR đã xác nhận';
    }
  }
}
