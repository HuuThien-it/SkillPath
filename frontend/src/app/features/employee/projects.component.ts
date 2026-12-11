import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, forkJoin } from 'rxjs';
import { SkillService } from '../../core/services/skill.service';
import { Skill } from '../../core/models/skill.model';
import { EmployeeProject, ProjectStatus, projectStatuses } from './employee.models';
import { ProjectSummaryComponent } from './project-summary.component';

@Component({
  imports: [FormsModule, ProjectSummaryComponent],
  templateUrl: './projects.component.html',
  styleUrl: './employee.css'
})
export class ProjectsComponent {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  private readonly catalog = inject(SkillService);
  private readonly url = '/api/my/projects';
  readonly projects = signal<EmployeeProject[]>([]);
  readonly skills = signal<Skill[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly editing = signal(false);
  readonly statuses = projectStatuses;
  readonly statusOptions: ProjectStatus[] = ['ONGOING', 'COMPLETED', 'CANCELLED'];
  draft = this.empty();

  constructor() { void this.load(); }

  load(): Promise<void> {
    return this.run(async () => {
      const data = await firstValueFrom(forkJoin({
        projects: this.http.get<EmployeeProject[]>(this.url),
        skills: this.catalog.getSkills()
      }));
      this.projects.set(data.projects);
      this.skills.set(data.skills);
    });
  }

  edit(project?: EmployeeProject): void {
    this.draft = project ? {...project, endedOn: project.endedOn ?? '', technologies: project.technologies ?? '',
      outcome: project.outcome ?? '', skillIds: project.skills.map(skill => skill.id)} : this.empty();
    this.error.set('');
    this.notice.set('');
    this.editing.set(true);
  }

  save(): Promise<void> {
    const {id, name, projectRole, description, startedOn, endedOn, status, technologies, outcome, skillIds, version} = this.draft;
    if (!name.trim() || !projectRole.trim() || !description.trim() || !startedOn ||
        (status !== 'ONGOING' && (!endedOn || endedOn < startedOn))) {
      this.error.set('Kiểm tra tên dự án, vai trò, mô tả và khoảng thời gian.');
      return Promise.resolve();
    }
    const body = {name, projectRole, startedOn, endedOn: status === 'ONGOING' ? null : endedOn,
      description, technologies, status, outcome, skillIds, version};
    return this.run(async () => {
      await firstValueFrom(id ? this.http.put(this.url + '/' + id, body) : this.http.post(this.url, body));
      this.editing.set(false);
      this.notice.set('Đã lưu dự án.');
      await this.refreshProjects();
    });
  }

  async remove(project: EmployeeProject): Promise<void> {
    if (!await this.confirmDialog.ask({ title: 'Xóa dự án?', message: project.name, confirmLabel: 'Xóa dự án', danger: true })) return;
    return this.run(async () => {
      await firstValueFrom(this.http.delete(this.url + '/' + project.id, {params: {version: project.version}}));
      if (this.draft.id === project.id) this.editing.set(false);
      this.notice.set('Đã xóa dự án.');
      await this.refreshProjects();
    });
  }

  skillOptions(): {id: number; name: string}[] {
    const options = new Map(this.skills().map(skill => [skill.id, skill]));
    const previous = this.projects().find(project => project.id === this.draft.id)?.skills ?? [];
    return [...options.values(), ...previous.filter(skill => !options.has(skill.id))];
  }

  private empty() {
    return {id: 0, name: '', projectRole: '', startedOn: '', endedOn: '', description: '',
      technologies: '', status: 'ONGOING' as ProjectStatus, outcome: '', skillIds: [] as number[], version: 0};
  }

  private async refreshProjects(): Promise<void> {
    this.projects.set(await firstValueFrom(this.http.get<EmployeeProject[]>(this.url)));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) {
      this.error.set(error instanceof HttpErrorResponse && error.status === 409
        ? 'Dự án đã thay đổi. Hãy tải lại và mở dự án để tiếp tục.'
        : error instanceof HttpErrorResponse && error.status === 400
          ? 'Kiểm tra ngày, nội dung và kỹ năng dự án.' : 'Không thể xử lý dữ liệu dự án.');
    } finally { this.busy.set(false); }
  }
}
