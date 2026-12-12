import { HttpClient } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmedSkill } from '../../core/models/my-skill.model';

export interface TargetGap {
  skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number; status: string;
}

@Component({
  selector: 'sp-personal-matrix',
  template: `
    <section class="sp-card">
      <h2>Ma trận năng lực cá nhân</h2>
      @if (loading()) { <p role="status">Đang tải kỹ năng chính thức…</p> }
      @else if (error()) { <p role="alert">Không thể tải kỹ năng chính thức.</p> }
      @else if (rows().length) {
        <div class="table-wrap" role="region" tabindex="0" aria-label="Ma trận năng lực cá nhân">
          <table>
            <thead><tr><th scope="col">Kỹ năng</th><th scope="col">Cấp chính thức</th><th scope="col">Yêu cầu</th>
              <th scope="col">Khoảng thiếu</th><th scope="col">Trạng thái</th></tr></thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr><th scope="row">{{ row.name }}</th><td>{{ row.level ?? 'Chưa xác nhận' }}</td>
                  <td>{{ row.required ?? '—' }}</td><td>{{ row.gap ?? '—' }}</td>
                  <td>{{ row.gap === null ? 'Ngoài khung vị trí đã chọn' :
                    row.gap === 0 ? 'Đã đạt' : row.level === null ? 'Chưa xác nhận' : 'Cần nâng cấp' }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      } @else { <p class="sp-empty">Chưa có kỹ năng chính thức hoặc yêu cầu vị trí để hiển thị.</p> }
    </section>
  `
})
export class PersonalMatrixComponent {
  readonly requirements = input<TargetGap[]>([]);
  private readonly skills = signal<ConfirmedSkill[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  readonly rows = computed(() => {
    const required = this.requirements();
    const official = new Map(this.skills().map(skill => [skill.skillId, skill]));
    const requiredIds = new Set(required.map(gap => gap.skillId));
    return [
      ...required.map(gap => ({
        id: gap.skillId, name: official.get(gap.skillId)?.skillName ?? gap.name,
        level: gap.confirmedLevel || null, required: gap.requiredLevel, gap: gap.gap
      })),
      ...this.skills().filter(skill => !requiredIds.has(skill.skillId)).map(skill => ({
        id: skill.skillId, name: skill.skillName, level: skill.level, required: null, gap: null
      }))
    ];
  });

  constructor() {
    const http = inject(HttpClient);
    http.get<ConfirmedSkill[]>('/api/my/skills').pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe({
      next: skills => { this.skills.set(skills); this.loading.set(false); },
      error: () => { this.error.set(true); this.loading.set(false); }
    });
  }
}
