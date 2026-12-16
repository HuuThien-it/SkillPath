import { TrainingRecognitionComponent } from '../training/training-recognition.component';
import { CompetencyVisualsComponent } from '../../shared/competency-visuals.component';
import { EmployeeProject } from '../employee/employee.models';
import { ProjectSummaryComponent } from '../employee/project-summary.component';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { SkillService } from '../../core/services/skill.service';
import { Skill } from '../../core/models/skill.model';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { Department, HrApi, Page, Position, hrParams, proposalStatus, saveHrFile } from './hr-api';

import { AvatarComponent } from '../../shared/avatar.component';

interface DirectoryPage extends Page<Employee> { skillTags?: Record<string, {id: number; name: string; level: number}[]>; }

interface Employee {
  id: number; name: string; username?: string; active: boolean; departmentId: number | null; department: string | null;
  positionId: number | null; position: string | null; manager: string | null; assignmentStatus: string;
}
interface Gap { skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number; }
interface Certificate { id: number; title: string; issuer: string | null; issuedOn: string | null;
  skill: string; reviewStatus: string | null; }
interface Profile {
  employee: Employee;
  skills: { id: number; name: string; level: number }[];
  certificates: Certificate[];
  projects: EmployeeProject[];
  gaps: { position: Position; coveragePercent: number; skills: Gap[] }[];
  roadmaps: { id: number; positionName: string }[];
}
interface CourseSuggestion { courseId: number; stepId: number; title: string; resourceUrl: string | null; skill: string; }
interface Roadmap {
  progress: number;
  steps: { id: number; skill: string; baselineLevel: number; targetLevel: number; progress: number }[];
}

@Component({
  imports: [FormsModule, DatePipe, RouterLink, ProjectSummaryComponent, AvatarComponent, TrainingRecognitionComponent, CompetencyVisualsComponent],
  templateUrl: './hr-employees.component.html',
  styleUrls: ['./hr.css', './employee-profile-bento.css']
})
export class HrEmployeesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = inject(HrApi);
  private readonly route = inject(ActivatedRoute);
  private readonly skillService = inject(SkillService);
  readonly isManager = inject(AuthService).user()?.role === 'MANAGER';
  private readonly employeeApi = this.isManager ? '/api/manager/employees' : '/api/hr/employees';
  readonly skills = signal<Skill[]>([]);
  private readonly defaultId = Number(this.route.snapshot.paramMap.get('id'));
  readonly routeHasProfile = () => this.defaultId > 0;
  skillId: number | null = null;
  minLevel: number | null = null;
  certificateQuery = '';
  projectQuery = '';
  readonly departments = signal<Department[]>([]);
  readonly positions = signal<Position[]>([]);
  readonly result = signal<DirectoryPage>({items: [], total: 0});
  readonly selected = signal<number | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly activeRoadmap = signal<{id: number; data: Roadmap; courses: CourseSuggestion[]} | null>(null);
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
    if (this.defaultId > 0) void this.open(this.defaultId);
    void this.search();
  }

  async loadOptions(): Promise<void> {
    this.optionError.set('');
    try {
      if (this.isManager) {
        const {positions, skills} = await firstValueFrom(forkJoin({
          positions: this.http.get<Position[]>('/api/positions'), skills: this.skillService.getSkills()
        }));
        this.positions.set(positions);
        this.skills.set(skills);
      } else {
        const {departments, positions} = await firstValueFrom(this.api.options());
        this.departments.set(departments);
        this.positions.set(positions);
      }
    } catch { this.optionError.set('Không thể tải bộ lọc nhân viên.'); }
  }

  search(): Promise<void> {
    if (this.loading()) return Promise.resolve();
    this.filters = hrParams({ q: this.q.trim(), departmentId: this.departmentId, positionId: this.positionId,
      active: this.active, skillId: this.skillId, minLevel: this.minLevel, certificate: this.certificateQuery.trim(),
      project: this.isManager ? null : this.projectQuery.trim() });
    return this.load(0);
  }

  reset(): void {
    this.q = this.certificateQuery = this.projectQuery = '';
    this.departmentId = this.positionId = this.skillId = this.minLevel = this.active = null;
    void this.search();
  }

  async load(page: number): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const params = this.filters.set('page', page).set('size', this.size);
      this.result.set(await firstValueFrom(this.http.get<DirectoryPage>(this.employeeApi, {params})));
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
      const data = await firstValueFrom(this.http.get<Profile>(this.employeeApi + '/' + id));
      if (this.selected() === id) this.profile.set(data);
    } catch {
      if (this.selected() === id) this.detailError.set('Không thể tải hồ sơ nhân viên.');
    } finally {
      if (this.selected() === id) this.detailLoading.set(false);
    }
  }

  async roadmap(id: number): Promise<void> {
    await this.detailAction(async () => {
      const {data, courses} = await firstValueFrom(forkJoin({
        data: this.http.get<Roadmap>('/api/roadmaps/' + id),
        courses: this.isManager ? this.http.get<CourseSuggestion[]>('/api/roadmaps/' + id + '/courses') : of([])
      }));
      this.activeRoadmap.set({id, data, courses});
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
