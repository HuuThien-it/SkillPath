import { EvidenceComponent } from '../evidence/evidence.component';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApprovalRequest } from '../../core/models/approval.model';
import { ApprovalService } from '../../core/services/approval.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [EvidenceComponent, CommonModule, FormsModule],
  templateUrl: './approvals.component.html',
  styleUrl: './approvals.component.css'
})
export class ApprovalsComponent implements OnInit {
  private readonly api = inject(ApprovalService);
  readonly auth = inject(AuthService);
  readonly pending = signal<ApprovalRequest[]>([]);
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selectedId = signal<number | null>(null);
  readonly selectedApprove = signal(true);
  evaluatedLevel = 1;
  comment = '';

  get isManager(): boolean { return this.auth.user()?.role === 'MANAGER'; }

  ngOnInit(): void { this.reload(); }

  reload(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getPending().subscribe({
      next: items => { this.pending.set(items); this.loading.set(false); },
      error: (err: HttpErrorResponse) => {
        this.error.set(err.error?.message ?? `Không thể tải danh sách (HTTP ${err.status}).`);
        this.loading.set(false);
      }
    });
  }

  choose(request: ApprovalRequest, approve: boolean): void {
    this.selectedId.set(request.id);
    this.selectedApprove.set(approve);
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
    if (!approve && !comment) {
      this.error.set('Vui lòng nhập lý do từ chối.');
      return;
    }
    if (this.isManager && approve && (this.evaluatedLevel < 1 || this.evaluatedLevel > 5)) {
      this.error.set('Cấp độ Manager đánh giá phải từ 1 đến 5.');
      return;
    }
    this.submitting.set(true);
    this.error.set('');
    const request$ = this.isManager
      ? this.api.reviewByManager(id, { approve, evaluatedLevel: approve ? this.evaluatedLevel : null, comment })
      : this.api.reviewByHr(id, { confirm: approve, comment });
    request$.subscribe({
      next: () => {
        this.submitting.set(false);
        this.cancel();
        this.notice.set(this.isManager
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
