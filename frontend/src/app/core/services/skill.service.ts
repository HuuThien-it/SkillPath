import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiHealth, Skill, SkillCapabilities, SkillPayload } from '../models/skill.model';

@Injectable({ providedIn: 'root' })
export class SkillService {
  private readonly http = inject(HttpClient);

  getSkills(): Observable<Skill[]> {
    return this.http.get<Skill[]>('/api/skills');
  }

  checkHealth(): Observable<ApiHealth> {
    return this.http.get<ApiHealth>('/api/health');
  }

  getCapabilities(): Observable<SkillCapabilities> {
    return this.http.get<SkillCapabilities>('/api/skills/capabilities');
  }

  createSkill(payload: SkillPayload): Observable<Skill> {
    return this.http.post<Skill>('/api/skills', payload);
  }

  updateSkill(id: number, payload: SkillPayload): Observable<Skill> {
    return this.http.put<Skill>(`/api/skills/${id}`, payload);
  }

  deactivateSkill(id: number): Observable<void> {
    return this.http.delete<void>(`/api/skills/${id}`);
  }
}
