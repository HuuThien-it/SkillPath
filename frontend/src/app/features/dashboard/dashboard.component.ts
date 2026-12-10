import { HrReportsComponent } from '../hr/hr-reports.component';
import { CompetencyDashboardComponent } from './competency-dashboard.component';
import { AuthService } from '../../core/services/auth.service';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Skill } from '../../core/models/skill.model';
import { SkillService } from '../../core/services/skill.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, CompetencyDashboardComponent, HrReportsComponent],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit {
  private readonly skillService = inject(SkillService);
  readonly role = inject(AuthService).user()?.role;
  readonly skills = signal<Skill[]>([]);
  readonly dbConnected = signal(false);
  readonly technicalCount = computed(() => this.skills().filter(s => s.category === 'TECHNICAL').length);
  readonly softCount = computed(() => this.skills().filter(s => s.category === 'SOFT').length);

  ngOnInit(): void { if (this.role !== 'HR' && this.role !== 'MANAGER') this.refresh(); }

  refresh(): void {
    this.skillService.checkHealth().subscribe({
      next: result => this.dbConnected.set(result.status === 'UP' && result.database === 'CONNECTED'),
      error: () => this.dbConnected.set(false)
    });
    this.skillService.getSkills().subscribe({
      next: skills => this.skills.set(skills),
      error: () => { this.skills.set([]); this.dbConnected.set(false); }
    });
  }
}
