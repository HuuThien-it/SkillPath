import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalDirective } from '../../shared/modal.directive';
import { StaffingApi, staffingError } from './staffing-api.service';
import { Catalog, Project, ProjectInput } from './staffing.models';

@Component({
  selector: 'sp-project-editor',
  imports: [FormsModule, ModalDirective],
  styleUrl: './staffing.css',
  template: `
    <dialog class="sp-dialog staffing-dialog" spModal aria-labelledby="staffing-project-editor"
      (dismissed)="!busy() && dismissed.emit()">
      <header><h2 id="staffing-project-editor">{{ project() ? 'Chỉnh sửa dự án' : 'Tạo dự án' }}</h2></header>
      @if (error()) { <p role="alert" class="sp-alert">{{ error() }}</p> }
      <form #form="ngForm" (ngSubmit)="save()">
        <fieldset class="sp-form-layout" [disabled]="busy()">
          <label class="sp-form-group">Mã dự án
            <input name="code" [(ngModel)]="draft.code" required maxlength="32" pattern="[A-Za-z0-9][A-Za-z0-9_-]{0,31}">
          </label>
          <label class="sp-form-group">Tên dự án
            <input name="name" [(ngModel)]="draft.name" required maxlength="150">
          </label>
          <label class="sp-form-group">Bắt đầu dự kiến
            <input name="start" type="date" [(ngModel)]="draft.startsOn" required>
          </label>
          <label class="sp-form-group">Kết thúc dự kiến
            <input name="end" type="date" [(ngModel)]="draft.endsOn" [min]="draft.startsOn" required>
          </label>
          <label class="sp-form-group">Phòng ban phụ trách
            <select name="department" [(ngModel)]="draft.departmentId">
              <option [ngValue]="null">Chưa chọn</option>
              @for (department of catalog()?.departments ?? []; track department.id) {
                <option [ngValue]="department.id">{{ department.name }}</option>
              }
              @if (unlistedDepartment; as department) {
                <option [ngValue]="department.departmentId">{{ department.department }} (ngừng hoạt động)</option>
              }
            </select>
          </label>
          <label class="sp-form-group">Mô tả
            <textarea name="description" [(ngModel)]="draft.description" maxlength="1000" rows="3"></textarea>
          </label>
          <label class="sp-check"><input name="published" type="checkbox" [(ngModel)]="draft.published">
            Công bố nội bộ khi dự án mở
          </label>
        </fieldset>
        <footer>
          <button class="sp-button" type="button" [disabled]="busy()" (click)="dismissed.emit()">Đóng</button>
          <button class="sp-button sp-button--primary" type="submit"
            [disabled]="busy() || form.invalid || !catalog()">Lưu dự án</button>
        </footer>
      </form>
    </dialog>
  `
})
export class ProjectEditorComponent {
  readonly project = input<Project>();
  readonly dismissed = output<void>();
  readonly saved = output<Project>();
  private readonly api = inject(StaffingApi);
  readonly catalog = signal<Catalog | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  draft: ProjectInput = {code: '', name: '', startsOn: '', endsOn: '', departmentId: null, description: '', published: false};

  ngOnInit() {
    const project = this.project();
    if (project) this.draft = {...project};
    this.api.catalog().subscribe({next: value => this.catalog.set(value), error: err => this.error.set(staffingError(err))});
  }

  get unlistedDepartment() {
    const project = this.project();
    return project?.departmentId && !this.catalog()?.departments.some(row => row.id === project.departmentId) ? project : null;
  }

  save() {
    this.busy.set(true);
    this.error.set('');
    this.api.saveProject(this.draft, this.project()?.id).subscribe({
      next: value => { this.busy.set(false); this.saved.emit(value); },
      error: err => { this.busy.set(false); this.error.set(staffingError(err)); }
    });
  }
}
