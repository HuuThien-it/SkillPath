import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalDirective } from '../../shared/modal.directive';
import { SkillTaxonomyComponent } from '../skills/skill-taxonomy.component';
import { StaffingApi, staffingError } from './staffing-api.service';
import { Catalog, Project, RoleDetails, RoleInput } from './staffing.models';

@Component({
  selector: 'sp-role-editor',
  imports: [FormsModule, ModalDirective, SkillTaxonomyComponent],
  styleUrl: './staffing.css',
  template: `
    <dialog class="sp-dialog staffing-dialog" spModal aria-labelledby="role-editor-title"
      (dismissed)="!busy() && dismissed.emit()">
      <header><h2 id="role-editor-title">{{ current() ? 'Chỉnh sửa vai trò' : 'Thêm vai trò' }}</h2></header>
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (catalog(); as options) {
        <form #form="ngForm" (ngSubmit)="save()" class="staffing-stack">
          <fieldset class="sp-form-layout" [disabled]="busy()">
            <label class="sp-form-group">Tên vai trò <input name="name" [(ngModel)]="draft.name" maxlength="120" required></label>
            <label class="sp-form-group">Số suất cần
              <input name="seats" type="number" min="1" max="500" [(ngModel)]="draft.seats" required>
            </label>
            <label class="sp-form-group">Ngày bắt đầu
              <input name="starts" type="date" [min]="project().startsOn" [max]="project().endsOn" [(ngModel)]="draft.startsOn" required>
            </label>
            <label class="sp-form-group">Ngày kết thúc
              <input name="ends" type="date" [min]="draft.startsOn" [max]="project().endsOn" [(ngModel)]="draft.endsOn" required>
            </label>
            <label class="sp-form-group">Nhiệm vụ
              <textarea name="description" [(ngModel)]="draft.description" maxlength="1000"></textarea>
            </label>
            <label class="sp-check"><input name="recruiting" type="checkbox" [(ngModel)]="draft.recruiting"> Mở tuyển chọn</label>
          </fieldset>
          <fieldset class="staffing-stack" [disabled]="busy()">
            <legend>Yêu cầu kỹ năng</legend>
            <p class="staffing-muted">Trọng số tương đối từ 1–100. Hệ thống tự chuẩn hóa theo tổng. Kỹ năng bắt buộc còn thiếu cần có lý do ngoại lệ khi phân công.</p>
            <label class="sp-form-group">Sao chép từ khung vị trí
              <select name="template" [(ngModel)]="draft.templatePositionId">
                <option [ngValue]="null">Nhập kỹ năng trực tiếp</option>
                @for (row of options.positions; track row.id) { <option [ngValue]="row.id">{{ row.name }}</option> }
              </select>
            </label>
            @if (draft.templatePositionId) {
              <p class="staffing-muted">Khi lưu, khung hiện tại sẽ được sao chép vào vai trò.</p>
            } @else {
              @for (row of draft.requirements; track row; let index = $index) {
                <div class="staffing-requirement">
                  <label class="sp-form-group">Kỹ năng
                    <select [name]="'skill' + index" [(ngModel)]="row.skillId" required>
                      <option [ngValue]="null">Chọn kỹ năng</option>
                      @for (skill of options.skills; track skill.id) {
                        <option [ngValue]="skill.id">{{ skill.name }}</option>
                      }
                      @if (retiredSkill(row.skillId); as skill) {
                        <option [ngValue]="skill.skillId">{{ skill.name }} (ngừng hoạt động)</option>
                      }
                    </select>
                  </label>
                  <label class="sp-form-group">Cấp tối thiểu
                    <select [name]="'level' + index" [(ngModel)]="row.minimumLevel">
                      @for (level of [1,2,3,4,5]; track level) { <option [ngValue]="level">{{ level }}</option> }
                    </select>
                  </label>
                  <label class="sp-form-group">Trọng số
                    <input type="number" [name]="'weight' + index" [(ngModel)]="row.weight" min="1" max="100" step="1" required>
                  </label>
                  <label class="sp-form-group">Mức ưu tiên
                    <select [name]="'type' + index" [(ngModel)]="row.type">
                      <option value="PREFERRED">Ưu tiên</option><option value="MANDATORY">Bắt buộc</option>
                    </select>
                  </label>
                  <button class="sp-button" type="button" [attr.aria-label]="'Bỏ yêu cầu ' + (index + 1)"
                    (click)="draft.requirements.splice(index, 1)">Bỏ</button>
                </div>
              }
              <button class="sp-button" type="button" [disabled]="draft.requirements.length >= 200"
                (click)="draft.requirements.push({skillId: null, minimumLevel: 1, weight: 1, type: 'PREFERRED'})">Thêm kỹ năng</button>
            }
            <app-skill-taxonomy />
          </fieldset>
          @if (current()?.role?.filled) {
            <label class="sp-check">
              <input type="checkbox" name="impact" [(ngModel)]="draft.acknowledgeImpact">
              Tôi đã xem lại ảnh hưởng của yêu cầu mới đến {{ current()?.role?.filled }} suất đã phân công.
            </label>
          }
          <footer>
            <button type="button" class="sp-button" [disabled]="busy()" (click)="dismissed.emit()">Đóng</button>
            <button type="submit" class="sp-button sp-button--primary" [disabled]="form.invalid || busy() || !validWeights()">Lưu vai trò</button>
          </footer>
        </form>
      } @else if (!error()) { <p role="status">Đang tải danh mục…</p> }
    </dialog>
  `
})
export class RoleEditorComponent {
  readonly project = input.required<Project>();
  readonly current = input<RoleDetails>();
  readonly dismissed = output<void>();
  readonly saved = output<RoleDetails>();
  private readonly api = inject(StaffingApi);
  readonly catalog = signal<Catalog | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);
  draft!: RoleInput;

  ngOnInit() {
    const current = this.current();
    const project = this.project();
    this.draft = {
      name: current?.role.name ?? '', description: current?.role.description ?? '', seats: current?.role.seats ?? 1,
      startsOn: current?.role.startsOn ?? project.startsOn, endsOn: current?.role.endsOn ?? project.endsOn,
      recruiting: current?.role.recruiting ?? true, requirements: (current?.requirements ?? []).map(row => ({...row})),
      templatePositionId: null, acknowledgeImpact: false, version: current?.role.version
    };
    this.api.catalog().subscribe({next: value => this.catalog.set(value), error: err => this.error.set(staffingError(err))});
  }

  retiredSkill(id: number | null) {
    if (this.catalog()?.skills.some(skill => skill.id === id)) return null;
    return this.current()?.requirements.find(skill => skill.skillId === id);
  }

  validWeights() {
    return !!this.draft.templatePositionId || this.draft.requirements.every(row => Number.isInteger(row.weight) && row.weight >= 1 && row.weight <= 100);
  }

  save() {
    if (!this.validWeights()) return;
    this.busy.set(true);
    this.error.set('');
    const input = {...this.draft, requirements: this.draft.templatePositionId ? [] : this.draft.requirements};
    this.api.saveRole(this.project().id, input, this.current()?.role.id).subscribe({
      next: value => { this.busy.set(false); this.saved.emit(value); },
      error: err => { this.busy.set(false); this.error.set(staffingError(err)); }
    });
  }
}
