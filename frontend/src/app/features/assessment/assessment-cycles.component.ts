import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Skill } from '../../core/models/skill.model';
import { AuthService } from '../../core/services/auth.service';
import { MetricComponent } from '../../shared/metric.component';
import { ModalDirective } from '../../shared/modal.directive';
import { Department, HrApi, hrParams } from '../hr/hr-api';

interface Cycle {
  id: number;
  name: string;
  startsOn: string;
  endsOn: string;
  status: 'UPCOMING' | 'OPEN' | 'CLOSED';
  employees: number;
  completed: number;
}
interface Member { employeeId: number; name: string; completed: boolean; }
interface Review { skillId: number; skill: string; reviewer: string; level: number; comment: string | null; reviewedAt: string; }

import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';

@Component({
  imports: [DatePipe, FormsModule, RouterLink, MetricComponent, ModalDirective, SkillTaxonomyComponent],
  templateUrl: './assessment-cycles.component.html',
  styles: [`.cycle-table { overflow-x: auto; margin-block-end: var(--sp-space-4); }
    .sp-form-layout > label { align-content: start; }
    :host { display: block; min-width: 0; }`]
})
export class AssessmentCyclesComponent {
  private readonly http = inject(HttpClient);
  private readonly hrApi = inject(HrApi);
  private readonly api = '/api/assessment-cycles';
  private readonly route = inject(ActivatedRoute);
  readonly manager = inject(AuthService).user()?.role === 'MANAGER';
  readonly cycles = signal<Cycle[]>([]);
  readonly departments = signal<Department[]>([]);
  readonly skills = signal<Skill[]>([]);
  readonly selected = signal<Cycle | null>(null);
  readonly members = signal<Member[]>([]);
  readonly reviewMember = signal<Member | null>(null);
  readonly history = signal<Review[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly size = 20;
  readonly statuses = { UPCOMING: 'Sắp mở', OPEN: 'Đang đánh giá', CLOSED: 'Đã kết thúc' };
  readonly levels = [1, 2, 3, 4, 5];
  page = 0;
  memberPage = 0;
  incomplete = false;
  name = '';
  startsOn = '';
  endsOn = '';
  departmentIds: number[] = [];
  skillId: number | null = null;
  level = 1;
  comment = '';

  constructor() { void this.initialize(); }

  async initialize(): Promise<void> {
    await this.run(async () => {
      if (this.manager) {
        this.skills.set(await firstValueFrom(this.http.get<Skill[]>('/api/skills')));
      } else {
        const options = await firstValueFrom(this.hrApi.departments());
        this.departments.set(options.filter(department => department.active));
      }
      await this.loadCycles(0);
      const id = Number(this.route.snapshot.queryParamMap.get('cycleId'));
      if (Number.isSafeInteger(id) && id > 0) {
        const match = await firstValueFrom(this.http.get<Cycle[]>(this.api, {params: hrParams({cycleId: id})}));
        if (match[0]) await this.loadMembers(match[0], false, 0);
      }
    });
  }

  changePage(page: number): void { void this.run(() => this.loadCycles(page)); }

  async create(): Promise<void> {
    if (!this.name.trim() || !this.startsOn || !this.endsOn || !this.departmentIds.length) return;
    await this.run(async () => {
      const created = await firstValueFrom(this.http.post<{id: number}>(this.api, {
        name: this.name.trim(), startsOn: this.startsOn, endsOn: this.endsOn, departmentIds: this.departmentIds
      }));
      this.name = '';
      this.departmentIds = [];
      this.startsOn = '';
      this.endsOn = '';
      this.notice.set('Đã tạo chu kỳ đánh giá.');
      await this.loadCycles(0);
      const cycle = this.cycles().find(item => item.id === created.id);
      if (cycle) await this.loadMembers(cycle, false, 0);
    });
  }

  open(cycle: Cycle): void { void this.run(() => this.loadMembers(cycle, false, 0)); }

  changeMembers(page: number): void {
    const cycle = this.selected();
    if (cycle) void this.run(() => this.loadMembers(cycle, this.incomplete, page));
  }

  async openHistory(member: Member): Promise<void> {
    const cycle = this.selected();
    if (!cycle) return;
    this.history.set([]);
    this.skillId = null;
    this.level = 1;
    this.comment = '';
    this.reviewMember.set(member);
    await this.run(() => this.loadHistory(cycle.id, member.employeeId));
  }

  closeHistory(): void { this.reviewMember.set(null); }

  async assess(): Promise<void> {
    const cycle = this.selected();
    const member = this.reviewMember();
    if (!cycle || !member || !this.skillId) return;
    await this.run(async () => {
      await firstValueFrom(this.http.post<void>(this.reviewUrl(cycle.id, member.employeeId), {
        skillId: this.skillId, level: this.level, comment: this.comment.trim()
      }));
      this.reviewMember.set(null);
      this.notice.set('Đã ghi đánh giá của Manager.');
      await this.loadCycles(this.page);
      const updated = this.cycles().find(item => item.id === cycle.id);
      if (updated) await this.loadMembers(updated, this.incomplete, this.memberPage);
    });
  }

  private async loadCycles(page: number): Promise<void> {
    this.cycles.set(await firstValueFrom(this.http.get<Cycle[]>(this.api, { params: hrParams({ page, size: this.size }) })));
    this.page = page;
  }

  private async loadMembers(cycle: Cycle, incomplete: boolean, page: number): Promise<void> {
    const params = hrParams({ page, size: this.size, incomplete });
    this.members.set(await firstValueFrom(this.http.get<Member[]>(this.api + '/' + cycle.id + '/members', { params })));
    this.selected.set(cycle);
    this.incomplete = incomplete;
    this.memberPage = page;
  }

  private async loadHistory(cycle: number, employee: number): Promise<void> {
    this.history.set(await firstValueFrom(this.http.get<Review[]>(this.reviewUrl(cycle, employee))));
  }

  private reviewUrl(cycle: number, employee: number): string { return `${this.api}/${cycle}/members/${employee}/reviews`; }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) {
      this.error.set(error instanceof HttpErrorResponse && error.error?.detail
        ? error.error.detail : 'Không thể xử lý dữ liệu chu kỳ. Vui lòng thử lại.');
    } finally { this.busy.set(false); }
  }
}
