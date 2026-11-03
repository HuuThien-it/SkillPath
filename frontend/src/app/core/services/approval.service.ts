import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApprovalRequest, HrReviewPayload, ManagerAssignment,
  ManagerReviewPayload } from '../models/approval.model';

@Injectable({ providedIn: 'root' })
export class ApprovalService {
  private readonly http = inject(HttpClient);

  getPending(): Observable<ApprovalRequest[]> {
    return this.http.get<ApprovalRequest[]>('/api/approvals');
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

  assignManager(employeeId: number, managerId: number): Observable<ManagerAssignment> {
    return this.http.put<ManagerAssignment>(`/api/manager-assignments/${employeeId}`, { managerId });
  }
}
