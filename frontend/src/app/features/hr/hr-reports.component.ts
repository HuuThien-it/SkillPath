import { DashboardDonutsComponent, DashboardChart } from '../../shared/dashboard-donuts.component';
import { MetricComponent } from '../../shared/metric.component';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DashboardHubComponent } from '../dashboard/dashboard-hub.component';
import { SmartInsightsComponent } from '../../shared/smart-insights.component';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { downloadLegacyExcel } from '../../shared/legacy-report';
import { Department, HrApi, Position, hrParams } from './hr-api';

interface DepartmentReport {
  departmentId: number | null; name: string | null; employees: number; confirmedSkills: number;
  pendingManager: number; pendingHr: number; evidenceRequested: number; roadmaps: number; completedRoadmaps: number;
  averageProgress: number | null;
}
interface Report {
  departments: DepartmentReport[];
  missingRequirements: number;
  missingByDepartment: Partial<Record<number, number>>;
}
interface TrainingNeed {
  departmentId: number | null; department: string | null; positionId: number; position: string;
  skillId: number; skill: string; requiredLevel: number; employees: number; courses: number;
}

@Component({
  selector: 'app-hr-reports',
  imports: [DashboardDonutsComponent, SmartInsightsComponent, FormsModule, RouterLink, MetricComponent, DashboardHubComponent],
  templateUrl: './hr-reports.component.html',
  styleUrl: './hr.css'
})
export class HrReportsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = inject(HrApi);
  readonly training = input(false);
  readonly departments = signal<Department[]>([]);
  readonly positions = signal<Position[]>([]);
  readonly loading = signal(false);
  readonly exporting = signal(false);
  readonly error = signal('');
  readonly optionError = signal('');
  readonly exportError = signal('');
  readonly report = signal<Report | null>(null);
  readonly totals = computed(() => this.report()?.departments.reduce((total, row) => ({
    employees: total.employees + row.employees,
    confirmed: total.confirmed + row.confirmedSkills,
    pendingManager: total.pendingManager + row.pendingManager,
    pendingHr: total.pendingHr + row.pendingHr,
    evidenceRequested: total.evidenceRequested + (row.evidenceRequested ?? 0)
  }), {employees: 0, confirmed: 0, pendingManager: 0, pendingHr: 0, evidenceRequested: 0}));
  readonly dashboardCharts = computed((): DashboardChart[] => {
    const rows=this.report()?.departments ?? [], totals=this.totals();
    if (!totals) return [];
    const roadmaps=rows.reduce((n,r)=>n+r.roadmaps,0), completed=rows.reduce((n,r)=>n+r.completedRoadmaps,0);
    return [
      {title:'Đề xuất đang trong quy trình xét duyệt',unit:'đề xuất',segments:[{label:'Chờ Manager',count:totals.pendingManager,color:'#7951e8'},{label:'Chờ HR',count:totals.pendingHr,color:'#1688a8'},{label:'Cần bổ sung minh chứng',count:totals.evidenceRequested,color:'#d97706'}]},
      {title:'Tiến độ hoàn thành lộ trình',unit:'lộ trình',segments:[{label:'Hoàn thành',count:completed,color:'#24855e'},{label:'Chưa hoàn thành',count:Math.max(0,roadmaps-completed),color:'#7951e8'}]}
    ];
  });
  readonly skillHighlights = computed(() => (this.report()?.departments ?? [])
    .filter(row => row.confirmedSkills > 0)
    .sort((a, b) => b.confirmedSkills - a.confirmedSkills)
    .slice(0, 5));
  readonly needs = signal<TrainingNeed[]>([]);
  readonly trainingSummaryError = signal(false);
  readonly trainingByPosition = computed(() => {
    const positions = new Map<number, {name: string; skills: Set<number>; requirements: number}>();
    for (const need of this.needs()) {
      const position = positions.get(need.positionId) ?? {name: need.position, skills: new Set<number>(), requirements: 0};
      position.skills.add(need.skillId);
      position.requirements += need.employees;
      positions.set(need.positionId, position);
    }
    return [...positions].map(([id, position]) => ({
      id, name: position.name, skills: position.skills.size, requirements: position.requirements
    })).sort((a, b) => b.requirements - a.requirements || a.name.localeCompare(b.name, 'vi'));
  });
  departmentId: number | null = null;
  positionId: number | null = null;
  private appliedParams = new HttpParams();

  ngOnInit(): void {
    void this.loadOptions();
    void this.load();
  }

  async loadOptions(): Promise<void> {
    this.optionError.set('');
    try {
      const {departments, positions} = await firstValueFrom(this.api.options());
      this.departments.set(departments);
      this.positions.set(positions);
    } catch { this.optionError.set('Không thể tải bộ lọc phòng ban và vị trí.'); }
  }

  async load(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.exportError.set('');
    this.trainingSummaryError.set(false);
    const params = hrParams({ departmentId: this.departmentId, positionId: this.positionId });
    try {
      if (this.training()) {
        this.needs.set(await firstValueFrom(this.http.get<TrainingNeed[]>('/api/hr/training-needs', {params})));
      } else {
        const [report, training] = await Promise.allSettled([
          firstValueFrom(this.http.get<Report>('/api/hr/reports', {params})),
          firstValueFrom(this.http.get<TrainingNeed[]>('/api/hr/training-needs', {params}))
        ]);
        if (report.status === 'rejected') throw report.reason;
        this.report.set(report.value);
        this.needs.set(training.status === 'fulfilled' ? training.value : []);
        this.trainingSummaryError.set(training.status === 'rejected');
      }
      this.appliedParams = params;
    } catch { this.error.set('Không thể tải dữ liệu. Hãy thử lại.'); }
    finally { this.loading.set(false); }
  }

  async export(): Promise<void> {
    this.exporting.set(true);
    this.exportError.set('');
    try {
      const blob = await firstValueFrom(this.http.get('/api/hr/reports.csv',
        {params: this.appliedParams, responseType: 'blob'}));
      await downloadLegacyExcel(blob, 'hr');
    } catch { this.exportError.set('Không thể xuất Excel. Hãy thử lại.'); }
    finally { this.exporting.set(false); }
  }
}

