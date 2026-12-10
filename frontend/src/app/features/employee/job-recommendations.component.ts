import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GapAnalysis } from './employee.models';

@Component({
  imports: [RouterLink],
  styleUrl: './employee.css',
  template: `
    <h1>Gợi ý vị trí công việc</h1>
    <p>Vị trí đang hoạt động được gợi ý khi kỹ năng chính thức đạt ít nhất 70% yêu cầu về kỹ năng và cấp độ.</p>
    @if (busy()) { <p role="status">Đang phân tích vị trí…</p> }
    @else if (error()) {
      <p role="alert">Không thể tải gợi ý vị trí.</p>
      <button type="button" (click)="load()">Tải lại</button>
    } @else {
      @for (match of matches(); track match.position.id) {
        <article class="employee-card">
          <h2>{{ match.position.name }} · {{ match.coveragePercent }}%</h2>
          <p>Đạt {{ match.achieved }}/{{ match.skills.length }} kỹ năng yêu cầu.</p>
          <ul class="employee-list">
            @for (skill of match.skills; track skill.skillId) {
              <li>{{ skill.name }} · {{ skill.confirmedLevel }}/{{ skill.requiredLevel }} · {{ skill.gap ? 'Thiếu ' + skill.gap + ' cấp' : 'Đã đạt' }}</li>
            }
          </ul>
          <div class="employee-controls">
            <a routerLink="/positions" [queryParams]="{position: match.position.id}">Xem Skill Gap</a>
            <a routerLink="/roadmap" [queryParams]="{position: match.position.id}">Lập lộ trình</a>
          </div>
        </article>
      } @empty {
        <p>Chưa có vị trí đạt ngưỡng phù hợp. Bạn có thể chọn một vị trí để xem kỹ năng cần phát triển.</p>
        <a routerLink="/positions">Phân tích Skill Gap</a>
      }
    }
  `
})
export class JobRecommendationsComponent {
  private readonly http = inject(HttpClient);
  readonly busy = signal(false);
  readonly error = signal(false);
  readonly matches = signal<GapAnalysis[]>([]);

  constructor() { this.load(); }

  load(): void {
    this.busy.set(true);
    this.error.set(false);
    this.http.get<GapAnalysis[]>('/api/positions/recommendations').subscribe({
      next: matches => { this.matches.set(matches); this.busy.set(false); },
      error: () => { this.error.set(true); this.busy.set(false); }
    });
  }
}
