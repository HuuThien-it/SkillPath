import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApprovalRequest, HrReviewPayload, ManagerAssignment,
  ManagerReviewPayload } from '../models/approval.model';

export interface ReviewEntry {
  id: number;
  stage: 'HR' | 'MANAGER';
  decision: string;
  reviewer: string;
  evaluatedLevel: number | null;
  comment: string | null;
  reviewedAt: string;
}

export interface HrQueueItem {
  proposal: ApprovalRequest;
  departmentId: number | null;
  history: ReviewEntry[];
}

@Injectable({ providedIn: 'root' })
export class ApprovalService {
  private readonly http = inject(HttpClient);

  getPending(): Observable<ApprovalRequest[]> {
    return this.http.get<ApprovalRequest[]>('/api/approvals');
  }

  getQueue(params: HttpParams, manager: boolean): Observable<{items: HrQueueItem[]; total: number}> {
    return this.http.get<{items: HrQueueItem[]; total: number}>('/api/approvals/' + (manager ? 'manager' : 'hr'), {params});
  }

  requestEvidence(id: number, comment: string): Observable<void> {
    return this.http.post<void>(`/api/approvals/${id}/request-evidence`, { comment });
  }

  getHrSkills(): Observable<{id: number; name: string}[]> {
    return this.http.get<{id: number; name: string}[]>('/api/approvals/hr/skills');
  }

  reviewByManager(id: number, payload: ManagerReviewPayload): Observable<ApprovalRequest> {
    return this.http.post<ApprovalRequest>(`/api/approvals/${id}/manager-review`, payload);
  }

  reviewByHr(id: number, payload: HrReviewPayload): Observable<ApprovalRequest> {
    return this.http.post<ApprovalRequest>(`/api/approvals/${id}/hr-review`, payload);
  }

  getAssignments(): Observable<ManagerAssignment[]> {
    return this.http.get<ManagerAssignment[]>('/api/manager-assignments');
  }

  assignManager(employeeId: number, managerId: number, snapshot?: {departmentId: number | null; assignedAt: string | null}): Observable<ManagerAssignment> {
    return this.http.put<ManagerAssignment>(`/api/manager-assignments/${employeeId}`, { managerId, snapshot });
  }
}
