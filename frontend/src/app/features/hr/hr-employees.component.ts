import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Department, HrApi, Page, Position, hrParams, proposalStatus, saveHrFile } from './hr-api';

interface Employee {
  id: number; name: string; active: boolean; departmentId: number | null; department: string | null;
  positionId: number | null; position: string | null; manager: string | null; assignmentStatus: string;
}
interface Gap { skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number; }
interface Certificate { id: number; title: string; issuer: string | null; issuedOn: string | null;
  skill: string; reviewStatus: string | null; }
interface Profile {
  employee: Employee;
  skills: { id: number; name: string; level: number }[];
  certificates: Certificate[];
  gaps: { position: Position; coveragePercent: number; skills: Gap[] }[];
  roadmaps: { id: number; positionName: string }[];
}
interface Roadmap {
  progress: number;
  steps: { id: number; skill: string; baselineLevel: number; targetLevel: number; progress: number }[];
}

@Component({
  imports: [FormsModule, DatePipe],
  templateUrl: './hr-employees.component.html',
  styleUrl: './hr.css'
})
export class HrEmployeesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = inject(HrApi);
  readonly departments = signal<Department[]>([]);
  readonly positions = signal<Position[]>([]);
  readonly result = signal<Page<Employee>>({items: [], total: 0});
  readonly selected = signal<number | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly activeRoadmap = signal<{id: number; data: Roadmap} | null>(null);
  readonly loading = signal(false);
  readonly detailLoading = signal(false);
  readonly actionLoading = signal(false);
  readonly error = signal('');
  readonly optionError = signal('');
  readonly detailError = signal('');
  readonly statusLabels = proposalStatus;
  readonly assignmentLabels: Record<string, string> = {
    ASSIGNED: 'Đang phụ trách', UNASSIGNED: 'Chưa phân công', INACTIVE_ASSIGNMENT: 'Phân công mất hiệu lực'
  };
  readonly size = 20;
  page = 0;
  q = '';
  departmentId: number | null = null;
  positionId: number | null = null;
  active: boolean | null = null;
  private filters = hrParams({});

  ngOnInit(): void {
    void this.loadOptions();
    void this.search();
  }

  async loadOptions(): Promise<void> {
    this.optionError.set('');
    try {
      const {departments, positions} = await firstValueFrom(this.api.options());
      this.departments.set(departments);
      this.positions.set(positions);
    } catch { this.optionError.set('Không thể tải bộ lọc phòng ban và vị trí.'); }
  }

  search(): Promise<void> {
    if (this.loading()) return Promise.resolve();
    this.filters = hrParams({ q: this.q.trim(), departmentId: this.departmentId, positionId: this.positionId,
      active: this.active });
    return this.load(0);
  }

  async load(page: number): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const params = this.filters.set('page', page).set('size', this.size);
      this.result.set(await firstValueFrom(this.http.get<Page<Employee>>('/api/hr/employees', {params})));
      this.page = page;
    } catch { this.error.set('Không thể tải danh sách nhân viên.'); }
    finally { this.loading.set(false); }
  }

  async open(id: number): Promise<void> {
    this.selected.set(id);
    this.profile.set(null);
    this.activeRoadmap.set(null);
    this.detailLoading.set(true);
    this.detailError.set('');
    try {
      const data = await firstValueFrom(this.http.get<Profile>('/api/hr/employees/' + id));
      if (this.selected() === id) this.profile.set(data);
    } catch {
      if (this.selected() === id) this.detailError.set('Không thể tải hồ sơ nhân viên.');
    } finally {
      if (this.selected() === id) this.detailLoading.set(false);
    }
  }

  async roadmap(id: number): Promise<void> {
    await this.detailAction(async () => {
      const data = await firstValueFrom(this.http.get<Roadmap>('/api/roadmaps/' + id));
      this.activeRoadmap.set({id, data});
    });
  }

  async certificate(file: Certificate): Promise<void> {
    await this.detailAction(async () => {
      const blob = await firstValueFrom(this.http.get('/api/evidence/' + file.id + '/file', {responseType: 'blob'}));
      const extension = {'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png'}[blob.type] ?? 'bin';
      saveHrFile(blob, 'minh-chung-' + file.id + '.' + extension);
    });
  }

  private async detailAction(action: () => Promise<void>): Promise<void> {
    this.actionLoading.set(true);
    this.detailError.set('');
    try { await action(); }
    catch { this.detailError.set('Không thể tải tệp hoặc lộ trình đã chọn.'); }
    finally { this.actionLoading.set(false); }
  }
}

