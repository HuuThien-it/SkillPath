import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Skill } from '../../core/models/skill.model';


interface Match { employeeId: number; fullName: string; skillName: string; level: number; certificateMatched: boolean; }
interface Page { items: Match[]; total: number; page: number; size: number; }
interface Criteria { skillId: number | null; minLevel: number; certificate: string; }

@Component({
  styleUrls: ['./people-search-polish.css'],
  imports: [FormsModule],
  templateUrl: './people-search.component.html',
  styles: [`
    :host { display:block; min-width:0; }
    form, section { padding:1rem; background:var(--sp-surface,#fff); border:1px solid var(--sp-border,#d8e1ee); border-radius:.75rem; margin-block:1rem; }
    form, .pages { display:flex; flex-wrap:wrap; gap:.75rem; align-items:end; }
    label { display:grid; gap:.35rem; min-width:0; max-width:100%; }
    select, input, button { padding:.5rem; max-width:100%; }
    button { background:var(--sp-primary,#2459d3); color:white; border:0; border-radius:.35rem; }
    button:disabled { opacity:.65; }
    button:focus-visible, select:focus-visible, input:focus-visible { outline:2px solid var(--sp-primary,#2459d3); outline-offset:2px; }
    ul { list-style:none; padding:0; }
    li { padding:.75rem 0; border-bottom:1px solid var(--sp-border,#d8e1ee); overflow-wrap:anywhere; }
  `]
})
export class PeopleSearchComponent {
  private readonly http = inject(HttpClient);
  readonly skills = signal<Skill[]>([]);
  readonly result = signal<Page | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly levels = [1, 2, 3, 4, 5];
  criteria: Criteria = { skillId: null, minLevel: 1, certificate: '' };
  private applied: Criteria | null = null;

  constructor() { void this.loadSkills(); }

  async loadSkills(): Promise<void> {
    await this.run(async () => {
      const skills = await firstValueFrom(this.http.get<Skill[]>('/api/skills'));
      this.skills.set(skills);
    });
  }

  search(): void {
    if (this.loading() || this.criteria.skillId === null) return;
    this.applied = { ...this.criteria };
    this.result.set(null);
    void this.open(0);
  }

  async open(page: number): Promise<void> {
    const criteria = this.applied;
    if (criteria === null || criteria.skillId === null || page < 0) return;
    const params = new HttpParams().set('skillId', criteria.skillId).set('minLevel', criteria.minLevel)
      .set('certificate', criteria.certificate.trim()).set('page', page);
    await this.run(async () => {
      this.result.set(await firstValueFrom(this.http.get<Page>('/api/people-search', { params })));
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try { await action(); }
    catch { this.error.set('Không tải được dữ liệu. Hãy thử lại.'); }
    finally { this.loading.set(false); }
  }
}
