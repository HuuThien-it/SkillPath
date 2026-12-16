import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Skill } from '../../core/models/skill.model';
import { AuthService } from '../../core/services/auth.service';
import { downloadLegacyExcel } from '../../shared/legacy-report';
import { hrParams } from '../hr/hr-api';

interface Match {
  employeeId: number;
  fullName: string;
  skillName: string | null;
  level: number;
  department: string | null;
  position: string | null;
}
interface Page { items: Match[]; total: number; page: number; size: number; }
interface Criteria {
  name: string;
  department: string;
  position: string;
  skillId: number | null;
  minLevel: number;
  certificate: string;
  project: string;
  technology: string;
  projectSkillId: number | null;
}
interface Saved { id: number; label: string; criteria: Criteria; }

import { AvatarComponent } from '../../shared/avatar.component';

@Component({
  styleUrl: './people-search-polish.css',
  imports: [AvatarComponent, FormsModule, RouterLink],
  templateUrl: './people-search.component.html'
})
export class PeopleSearchComponent {
  private readonly http = inject(HttpClient);
  readonly isManager = inject(AuthService).user()?.role === 'MANAGER';
  readonly skills = signal<Skill[]>([]);
  readonly result = signal<Page | null>(null);
  readonly saved = signal<Saved[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly levels = [1, 2, 3, 4, 5];
  readonly fields = [
    { key: 'name', label: 'Tên nhân viên', max: 120 },
    { key: 'department', label: 'Phòng ban', max: 120 },
    { key: 'position', label: 'Vị trí hiện tại', max: 120 },
    { key: 'certificate', label: 'Chứng chỉ hoặc tổ chức cấp', max: 150 },
    { key: 'project', label: 'Dự án', max: 150 },
    { key: 'technology', label: 'Công nghệ trong dự án', max: 150 }
  ] as const;
  criteria: Criteria = { name: '', department: '', position: '', skillId: null, minLevel: 1,
    certificate: '', project: '', technology: '', projectSkillId: null };
  label = '';
  savedPage = 0;
  private applied: Criteria | null = null;
  private readonly endpoint = '/api/people-search';

  constructor() { void this.initialize(); }

  async initialize(): Promise<void> {
    await this.run(async () => {
      this.skills.set(await firstValueFrom(this.http.get<Skill[]>('/api/skills')));
      await this.loadSaved(0);
    });
  }

  search(): void {
    if (this.loading()) return;
    this.applied = { ...this.criteria };
    this.result.set(null);
    void this.open(0);
  }

  async open(page: number): Promise<void> {
    if (!this.applied || page < 0) return;
    const params = hrParams({...this.applied, page});
    await this.run(async () => {
      this.result.set(await firstValueFrom(this.http.get<Page>(this.endpoint, { params })));
    });
  }

  async export(): Promise<void> {
    if (!this.applied) return;
    const params = hrParams({...this.applied});
    await this.run(async () => {
      const csv = await firstValueFrom(this.http.get(this.endpoint + '/export', { params, responseType: 'blob' }));
      await downloadLegacyExcel(csv, 'people');
    }, 'Không thể xuất Excel. Hãy thử thu hẹp bộ lọc.');
  }

  async save(): Promise<void> {
    if (!this.applied || !this.label.trim()) return;
    await this.run(async () => {
      await firstValueFrom(this.http.post<void>(this.endpoint + '/saved', { label: this.label.trim(), criteria: this.applied }));
      this.label = '';
      await this.loadSaved(0);
      this.notice.set('Đã lưu bộ lọc.');
    });
  }

  apply(item: Saved): void {
    this.criteria = {...item.criteria};
    this.search();
  }

  async remove(id: number): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.http.delete<void>(this.endpoint + '/saved/' + id));
      await this.loadSaved(this.savedPage);
      if (!this.saved().length && this.savedPage > 0) await this.loadSaved(this.savedPage - 1);
      this.notice.set('Đã bỏ bộ lọc đã lưu.');
    });
  }

  changeSavedPage(page: number): void { void this.run(() => this.loadSaved(page)); }

  private async loadSaved(page: number): Promise<void> {
    this.saved.set(await firstValueFrom(this.http.get<Saved[]>(this.endpoint + '/saved', {
      params: hrParams({page})
    })));
    this.savedPage = page;
  }

  private async run(action: () => Promise<void>, fallback = 'Không tải được dữ liệu. Hãy thử lại.'): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof HttpErrorResponse ? error.error?.detail || fallback : fallback); }
    finally { this.loading.set(false); }
  }
}
