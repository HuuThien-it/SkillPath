import { Component, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Skill } from '../../core/models/skill.model';
import { MySkillRequest } from '../../core/models/my-skill.model';
import { SkillService } from '../../core/services/skill.service';
import { MySkillService } from '../../core/services/my-skill.service';
import { EvidenceComponent } from './evidence.component';

@Component({
  imports: [EvidenceComponent],
  styleUrl: '../employee/employee.css',
  template: `
    @if (error()) {
      <p role="alert">Không thể tải danh mục kỹ năng và đề xuất.</p>
      <button type="button" (click)="load()">Tải lại</button>
    }
    @if (busy()) { <p role="status">Đang tải danh mục…</p> }
    <section class="employee-card">
      <app-evidence [skills]="skills()" [proposals]="proposals()" [standalonePage]="true" />
    </section>
  `
})
export class EmployeeEvidenceComponent {
  private readonly catalog = inject(SkillService);
  private readonly mySkills = inject(MySkillService);
  readonly skills = signal<Skill[]>([]);
  readonly proposals = signal<MySkillRequest[]>([]);
  readonly busy = signal(false);
  readonly error = signal(false);

  constructor() { this.load(); }

  load(): void {
    this.busy.set(true);
    this.error.set(false);
    forkJoin({skills: this.catalog.getSkills(), proposals: this.mySkills.getRequests()}).subscribe({
      next: data => {
        this.skills.set(data.skills);
        this.proposals.set(data.proposals.filter(proposal => ['PENDING_MANAGER', 'EVIDENCE_MANAGER', 'EVIDENCE_HR'].includes(proposal.status)));
        this.busy.set(false);
      },
      error: () => { this.error.set(true); this.busy.set(false); }
    });
  }
}
