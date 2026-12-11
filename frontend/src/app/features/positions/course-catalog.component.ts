import { ConfirmDialogService } from '../../shared/confirm-dialog.component';
import { HttpClient } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

interface Item { id: number; name: string; }
interface Position extends Item { active: boolean; }
interface Employee extends Item { positionId: number | null; }
interface Course { id?: number; skillId: number | null; targetLevel: number; title: string; resourceUrl: string; active: boolean; }

@Component({
  selector: 'app-course-catalog',
  imports: [FormsModule],
  template: `
    <section class="sp-card">
      <h2>Vị trí hiện tại của nhân viên</h2>
      <form class="sp-filters" (ngSubmit)="assign()">
        <label>Nhân viên
          <select name="employee" [ngModel]="employeeId" (ngModelChange)="chooseEmployee($event)">
            <option [ngValue]="null">Chọn nhân viên</option>
            @for (e of employees(); track e.id) { <option [ngValue]="e.id">{{ e.name }}</option> }
          </select>
        </label>
        <label>Vị trí hiện tại
          <select name="position" [(ngModel)]="positionId">
            <option [ngValue]="null">Chọn vị trí</option>
            @for (p of positions(); track p.id) {
              <option [ngValue]="p.id" [disabled]="!p.active">{{ p.name }}{{ p.active ? '' : ' (đã tắt)' }}</option>
            }
          </select>
        </label>
        <button type="submit" [disabled]="busy() || !employeeId || !positionId">Lưu vị trí</button>
      </form>
    </section>
    <section class="sp-card" id="course-catalog">
      <h2>Danh mục khóa học</h2>
      <ul class="course-list">
        @for (course of courses(); track course.id) {
          <li><div><strong>{{ course.title }}</strong><br>
            <small>{{ skillName(course.skillId) }} · Cấp {{ course.targetLevel }}/5 · {{ course.active ? 'Đang hoạt động' : 'Đã tắt' }}</small></div>
            <button type="button" [disabled]="busy()" (click)="draft = { ...course }">Chỉnh sửa</button>
          </li>
        } @empty { <li>Chưa có khóa học.</li> }
      </ul>
      <h3>{{ draft.id ? 'Chỉnh sửa khóa học' : 'Thêm khóa học' }}</h3>
      <form class="sp-form-layout" (ngSubmit)="save()" #courseForm="ngForm">
        <label>Tên khóa học <input name="title" [(ngModel)]="draft.title" maxlength="150" required></label>
        <label>Kỹ năng <select name="skill" [(ngModel)]="draft.skillId" required>
          <option [ngValue]="null">Chọn kỹ năng</option>
          @for (skill of skills(); track skill.id) { <option [ngValue]="skill.id">{{ skill.name }}</option> }
        </select></label>
        <label>Cấp độ mục tiêu <select name="level" [(ngModel)]="draft.targetLevel">
          @for (level of [1,2,3,4,5]; track level) { <option [ngValue]="level">{{ level }}/5</option> }
        </select></label>
        <label>URL tài liệu HTTPS <input name="url" type="url" [(ngModel)]="draft.resourceUrl" maxlength="500"></label>
        <label class="sp-check"><input name="active" type="checkbox" [(ngModel)]="draft.active"> Đang hoạt động</label>
        <div class="sp-actions"><button type="submit" [disabled]="busy() || courseForm.invalid">{{ draft.id ? 'Lưu thay đổi' : 'Thêm khóa học' }}</button>
        @if (draft.id) { <button type="button" (click)="clear()">Hủy sửa</button> }
        </div>
      </form>
    </section>
    @if (busy()) { <p role="status">Đang xử lý…</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
  `,
  styles: [`
    .course-list { list-style: none; padding: 0; }
    .course-list li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
      padding-block: 12px; border-bottom: 1px solid var(--sp-border); overflow-wrap: anywhere; }
    .course-list small { color: var(--sp-muted); }
    #course-catalog { scroll-margin-block-start: 1rem; }
  `]
})
export class CourseCatalogComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly skills = input<Item[]>([]);
  readonly positions = input<Position[]>([]);
  readonly courses = signal<Course[]>([]);
  readonly employees = signal<Employee[]>([]);
  readonly busy = signal(false);
  readonly notice = signal('');
  readonly error = signal('');
  draft!: Course;
  employeeId: number | null = null;
  positionId: number | null = null;

  constructor() { this.clear(); }

  ngOnInit(): void {
    void this.run(async () => {
      const [courses, employees] = await Promise.all([
        firstValueFrom(this.http.get<Course[]>('/api/courses')),
        firstValueFrom(this.http.get<Employee[]>('/api/employee-positions'))
      ]);
      this.courses.set(courses);
      this.employees.set(employees);
    });
  }

  chooseEmployee(id: number | null): void {
    this.employeeId = id;
    this.positionId = this.employees().find(employee => employee.id === id)?.positionId ?? null;
  }

  async assign(): Promise<void> {
    const employee = this.employeeId;
    const positionId = this.positionId;
    if (employee === null || positionId === null || !await this.confirmDialog.ask({ title: 'Lưu thay đổi vị trí hiện tại của nhân viên?', confirmLabel: 'Lưu vị trí' })) return;
    await this.run(async () => {
      await firstValueFrom(this.http.put('/api/employee-positions/' + employee, { positionId }));
      this.employees.update(rows => rows.map(row => row.id === employee ? { ...row, positionId } : row));
      this.notice.set('Đã lưu vị trí hiện tại.');
    });
  }

  async save(): Promise<void> {
    const current = this.courses().find(course => course.id === this.draft.id);
    if (current?.active && !this.draft.active && !await this.confirmDialog.ask({ title: 'Ngừng hoạt động khóa học này?', confirmLabel: 'Ngừng hoạt động', danger: true })) return;
    await this.run(async () => {
      const body = { ...this.draft, title: this.draft.title.trim(), resourceUrl: this.draft.resourceUrl || null };
      const request = this.draft.id ? this.http.put('/api/courses/' + this.draft.id, body)
        : this.http.post('/api/courses', body);
      await firstValueFrom(request);
      this.clear();
      this.courses.set(await firstValueFrom(this.http.get<Course[]>('/api/courses')));
      this.notice.set('Đã lưu khóa học.');
    });
  }

  clear(): void {
    this.draft = { skillId: null, title: '', targetLevel: 1, resourceUrl: '', active: true };
  }

  skillName(id: number | null): string {
    return this.skills().find(skill => skill.id === id)?.name ?? 'Kỹ năng #' + id;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch { this.error.set('Không thể lưu hoặc tải dữ liệu. Kiểm tra vị trí, kỹ năng và URL HTTPS.'); }
    finally { this.busy.set(false); }
  }
}
