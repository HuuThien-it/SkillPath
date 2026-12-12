import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { CourseCatalogComponent } from './course-catalog.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';

interface Position { id: number; name: string; description: string | null; active: boolean; }
interface Requirement { skillId: number | null; level: number; }
interface Skill { id: number; name: string; }
import { PersonalMatrixComponent, TargetGap } from '../skill-matrix/personal-matrix.component';
interface CourseSuggestion { courseId: number; stepId: number; title: string; resourceUrl: string | null; skill: string; reason: string; }
interface Analysis { position: Position; skills: TargetGap[]; achieved: number; outstanding: number; coveragePercent: number; }

import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, CourseCatalogComponent, SkillTaxonomyComponent, PersonalMatrixComponent],
  templateUrl: './positions.component.html',
  styles: [`
    :host { display: block; }
    app-skill-taxonomy { display: block; margin-block: var(--sp-space-3); }
    .position-requirement { padding-block: var(--sp-space-3); border-top: 1px solid var(--sp-border); }
    .position-requirement label:first-child { flex-grow: 2; }
    table { min-width: 34rem; }
  `]
})
export class PositionsComponent {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly route = inject(ActivatedRoute);
  readonly matrixView = signal(this.route.snapshot.queryParamMap.get('view') === 'matrix');
  readonly currentPosition = signal<number | null>(null);
  readonly courses = signal<CourseSuggestion[]>([]);
  readonly courseError = signal(false);
  readonly isHr = inject(AuthService).user()?.role === 'HR';
  readonly positions = signal<Position[]>([]);
  readonly catalog = signal<Skill[]>([]);
  readonly result = signal<Analysis | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly statusLabels: Record<string, string> = {
    ACHIEVED: 'Đã đạt', MISSING: 'Chưa xác nhận', NEED_IMPROVEMENT: 'Cần nâng cấp'
  };
  readonly draftReady = signal(true);
  selectedId: number | null = null;
  draft = { name: '', description: '', active: true, skills: [] as Requirement[] };

  constructor() {
    const fromLink = Number(this.route.snapshot.queryParamMap.get('position'));
    void this.run(async () => {
      await this.loadPositions();
      if (this.isHr) this.catalog.set(await firstValueFrom(this.http.get<Skill[]>('/api/skills')));
      else {
        try {
          const current = await firstValueFrom(this.http.get<{positionId: number | null}>('/api/employee-positions/me'));
          this.currentPosition.set(current.positionId);
        } catch { /* A target position can still be selected manually. */ }
      }
    }).then(() => {
      const initial = fromLink || (this.matrixView() ? this.currentPosition() : null);
      if (!this.isHr && this.positions().some(position => position.id === initial)) void this.select(initial);
    });
  }

  async select(id: number | null): Promise<void> {
    this.selectedId = id;
    this.draftReady.set(id === null);
    this.result.set(null);
    this.courses.set([]);
    this.courseError.set(false);
    await this.run(async () => {
      if (id === null) {
        this.draft = { name: '', description: '', active: true, skills: [] };
      } else if (this.isHr) {
        const framework = await firstValueFrom(this.http.get<{ position: Position; skills: Requirement[] }>(
          '/api/positions/' + id));
        this.draft = { ...framework.position, description: framework.position.description ?? '',
          skills: framework.skills.map(({ skillId, level }) => ({ skillId, level })) };
        this.draftReady.set(true);
      } else {
        const url = '/api/positions/' + id + '/gap';
        this.result.set(await firstValueFrom(this.http.get<Analysis>(url)));
        try { this.courses.set(await firstValueFrom(this.http.get<CourseSuggestion[]>(url + '/courses'))); }
        catch { this.courseError.set(true); }
      }
    });
  }

  async save(): Promise<void> {
    if (!this.draftReady()) return;
    const current = this.positions().find(position => position.id === this.selectedId);
    if (current?.active && !this.draft.active && !await this.confirmDialog.ask({ title: 'Ngừng hoạt động vị trí này?', confirmLabel: 'Ngừng hoạt động', danger: true })) return;
    await this.run(async () => {
      const seen = new Set(this.draft.skills.map(row => row.skillId));
      if (!this.draft.name.trim() || seen.has(null) || seen.size !== this.draft.skills.length ||
          this.draft.skills.some(row => !Number.isInteger(row.level) || row.level < 1 || row.level > 5)) {
        this.error.set('Kiểm tra tên, kỹ năng trùng và cấp độ yêu cầu từ 1 đến 5.');
        return;
      }
      const request = this.selectedId === null ? this.http.post<{ position: Position }>('/api/positions', this.draft)
        : this.http.put<{ position: Position }>('/api/positions/' + this.selectedId, this.draft);
      const saved = await firstValueFrom(request);
      this.selectedId = saved.position.id;
      await this.loadPositions();
      this.notice.set('Đã lưu khung năng lực.');
    });
  }

  private async loadPositions(): Promise<void> {
    this.positions.set(await firstValueFrom(this.http.get<Position[]>('/api/positions')));
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await operation();
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse
        ? error.error?.detail ?? error.error?.message ?? `Yêu cầu thất bại (HTTP ${error.status}).`
        : 'Không thể xử lý yêu cầu.');
    } finally {
      this.busy.set(false);
    }
  }
}
