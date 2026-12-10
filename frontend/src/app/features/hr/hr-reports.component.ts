import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Department, HrApi, Position, hrParams, saveHrFile } from './hr-api';

interface DepartmentReport {
  departmentId: number | null; name: string | null; employees: number; confirmedSkills: number;
  pendingManager: number; pendingHr: number; roadmaps: number; completedRoadmaps: number;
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
  imports: [FormsModule, RouterLink],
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
  readonly needs = signal<TrainingNeed[]>([]);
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
    const params = hrParams({ departmentId: this.departmentId, positionId: this.positionId });
    try {
      if (this.training()) {
        this.needs.set(await firstValueFrom(this.http.get<TrainingNeed[]>('/api/hr/training-needs', {params})));
      } else {
        this.report.set(await firstValueFrom(this.http.get<Report>('/api/hr/reports', {params})));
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
      saveHrFile(blob, 'skillpath-hr.csv');
    } catch { this.exportError.set('Không thể xuất CSV. Hãy thử lại.'); }
    finally { this.exporting.set(false); }
  }
}

