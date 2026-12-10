import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';

interface Position { id: number; name: string; }
interface Target { id: number; positionName: string; }
interface Step { id: number; skill: string; baselineLevel: number; targetLevel: number; progress: number; version: number; status: string; action: string; }
interface Suggestion { stepId: number; courseId: number; title: string; resourceUrl: string | null; reason: string; }
interface Roadmap {
  target: Target;
  steps: Step[];
  progress: number;
  history: { stepId: number; previousProgress: number; progress: number; changedAt: string }[];
}

@Component({
  standalone: true,
  imports: [FormsModule, DatePipe],
  templateUrl: './roadmap.component.html',
  styles: [`
    .roadmap-card { background: var(--sp-surface, #fff); border: 1px solid var(--sp-border, #d8e1ee); border-radius: .9rem; padding: 1rem; margin-block: 1rem; }
    .controls { display: flex; flex-wrap: wrap; align-items: end; gap: .75rem; }
    label { display: grid; gap: .35rem; min-width: 0; max-width: 100%; }
    select, input, button { padding: .5rem; max-width: 100%; }
    input { width: 7rem; }
    button { background: var(--sp-primary, #2459d3); color: white; border: 0; border-radius: .4rem; }
    progress { width: 100%; accent-color: var(--sp-primary, #2459d3); }
    button:disabled { opacity: .65; }
    p, h2, h3 { overflow-wrap: anywhere; }
  `]
})
export class RoadmapComponent {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly positions = signal<Position[]>([]);
  readonly targets = signal<Target[]>([]);
  readonly roadmap = signal<Roadmap | null>(null);
  readonly suggestions = signal<Suggestion[]>([]);
  readonly suggestionError = signal(false);
  readonly currentPosition = signal<string | null>(null);
  readonly labels: Record<string, string> = {
    NOT_STARTED: 'Chưa bắt đầu', IN_PROGRESS: 'Đang thực hiện', COMPLETED: 'Đã hoàn thành'
  };
  inputs: Record<number, number> = {};
  positionId: number | null = null;
  roadmapId: number | null = null;

  constructor() {
    void this.run(async () => {
      const [positions, targets, employee] = await Promise.all([
        firstValueFrom(this.http.get<Position[]>('/api/positions')),
        firstValueFrom(this.http.get<Target[]>('/api/roadmaps')),
        firstValueFrom(this.http.get<{ name: string | null }>('/api/employee-positions/me'))
      ]);
      this.positions.set(positions);
      this.targets.set(targets);
      this.currentPosition.set(employee.name);
      const requestedPosition = Number(this.route.snapshot.queryParamMap.get('position'));
      const requestedRoadmap = Number(this.route.snapshot.queryParamMap.get('roadmap'));
      this.positionId = positions.some(position => position.id === requestedPosition) ? requestedPosition : null;
      if (targets.some(target => target.id === requestedRoadmap)) {
        await this.display(await firstValueFrom(this.http.get<Roadmap>('/api/roadmaps/' + requestedRoadmap)));
      }
    });
  }

  create(): void {
    const positionId = this.positionId;
    if (positionId === null) return;
    void this.run(async () => {
      const roadmap = await firstValueFrom(this.http.post<Roadmap>('/api/roadmaps', { positionId }));
      this.targets.update(items => items.some(item => item.id === roadmap.target.id)
        ? items : [roadmap.target, ...items]);
      await this.display(roadmap);
    });
  }

  open(id: number | null): void {
    if (this.busy()) return;
    if (id === null) {
      this.roadmapId = null;
      this.roadmap.set(null);
      return;
    }
    void this.run(async () => this.display(await firstValueFrom(this.http.get<Roadmap>(`/api/roadmaps/${id}`))));
  }

  save(step: Step): void {
    const roadmap = this.roadmap();
    const progress = this.inputs[step.id];
    if (!roadmap || !Number.isInteger(progress) || progress < 0 || progress > 100) {
      this.error.set('Nhập tiến độ nguyên từ 0 đến 100.');
      return;
    }
    void this.run(async () => {
      const updated = await firstValueFrom(this.http.put<Roadmap>(
        `/api/roadmaps/${roadmap.target.id}/steps/${step.id}`, { progress, version: step.version }));
      await this.display(updated);
    });
  }

  coursesFor(stepId: number): Suggestion[] {
    return this.suggestions().filter(course => course.stepId === stepId);
  }

  stepName(roadmap: Roadmap, stepId: number): string {
    return roadmap.steps.find(step => step.id === stepId)?.skill ?? '';
  }

  private async display(roadmap: Roadmap): Promise<void> {
    this.roadmap.set(roadmap);
    this.suggestions.set([]);
    this.suggestionError.set(false);
    try {
      this.suggestions.set(await firstValueFrom(this.http.get<Suggestion[]>('/api/roadmaps/' + roadmap.target.id + '/courses')));
    } catch {
      this.suggestionError.set(true);
    }
    this.roadmapId = roadmap.target.id;
    this.inputs = Object.fromEntries(roadmap.steps.map(step => [step.id, step.progress]));
  }

  private async run(operation: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await operation();
    } catch (error) {
      this.error.set(error instanceof HttpErrorResponse
        ? error.status === 409 ? 'Dữ liệu đã thay đổi hoặc vị trí chưa có khung năng lực. Hãy tải lại và thử lại.'
          : error.error?.detail ?? 'Không thể tải hoặc cập nhật lộ trình.'
        : 'Không thể tải hoặc cập nhật lộ trình.');
    } finally {
      this.busy.set(false);
    }
  }
}