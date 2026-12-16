import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';

interface Cycle {
  id: number;
  name: string;
  startsOn: string;
  endsOn: string;
  completed: boolean;
}

@Component({
  imports: [DatePipe, RouterLink],
  template: `
    <header class="sp-page-header"><div><h1>Chu kỳ đánh giá của tôi</h1></div></header>
    @if (focused()) { <a class="sp-button" routerLink="/assessment-cycles/mine">Xem tất cả chu kỳ</a> }
    @if (loading()) { <p role="status">Đang tải chu kỳ…</p> }
    @else if (failed()) { <p role="alert">Không thể tải chu kỳ đánh giá.</p> }
    @else {
      @for (cycle of cycles(); track cycle.id) {
        <article class="sp-card cycle">
          <h2>{{ cycle.name }}</h2>
          <p>{{ cycle.startsOn | date:'dd.MM.yyyy' }} – {{ cycle.endsOn | date:'dd.MM.yyyy' }}</p>
          <span class="sp-status">{{ cycle.completed ? 'Đã có đánh giá' : 'Chưa có đánh giá' }}</span>
        </article>
      } @empty { <p class="sp-card sp-empty">Không tìm thấy chu kỳ đánh giá phù hợp.</p> }
    }
  `,
  styles: ['.cycle { margin-block: .75rem; }']
})
export class MyAssessmentCyclesComponent {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly focused = signal(false);
  readonly cycles = signal<Cycle[]>([]);

  constructor() {
    this.route.queryParamMap.pipe(
      tap(() => { this.failed.set(false); this.loading.set(true); }),
      switchMap(query => {
        const id = Number(query.get('cycleId'));
        const params: Record<string, number> = Number.isSafeInteger(id) && id > 0 ? {cycleId: id} : {};
        this.focused.set(params['cycleId'] !== undefined);
        return this.http.get<Cycle[]>('/api/assessment-cycles/mine', {params}).pipe(catchError(() => {
          this.failed.set(true);
          return of([]);
        }));
      }),
      takeUntilDestroyed(this.destroy)
    ).subscribe(cycles => { this.cycles.set(cycles); this.loading.set(false); });
  }
}
