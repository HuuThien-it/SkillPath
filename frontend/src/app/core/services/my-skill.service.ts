import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ConfirmedSkill, CreateMySkillRequest, MySkillRequest } from '../models/my-skill.model';

@Injectable({ providedIn: 'root' })
export class MySkillService {
  private readonly http = inject(HttpClient);

  reviewReadiness() {
    return this.http.get<{managerAssigned: boolean}>('/api/my/skill-review-readiness');
  }

  getConfirmedSkills(): Observable<ConfirmedSkill[]> {
    return this.http.get<ConfirmedSkill[]>('/api/my/skills');
  }

  getRequests(): Observable<MySkillRequest[]> {
    return this.http.get<MySkillRequest[]>('/api/my/skill-requests');
  }

  resubmit(id: number): Observable<void> {
    return this.http.post<void>(`/api/my/skill-requests/${id}/resubmit`, {});
  }

  createRequest(data: CreateMySkillRequest): Observable<MySkillRequest> {
    return this.http.post<MySkillRequest>('/api/my/skill-requests', data);
  }
}
