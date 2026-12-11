import { ModalDirective } from '../../../shared/modal.directive';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { SkillPayload } from '../../../core/models/skill.model';

/** Form thêm/sửa kỹ năng; chỉ xử lý giao diện và kiểm tra dữ liệu đầu vào. */
@Component({
  selector: 'app-skill-form',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalDirective],
  templateUrl: './skill-form.component.html',
  styleUrl: './skill-form.component.css'
})
export class SkillFormComponent {
  @Input({ required: true }) draft!: SkillPayload;
  @Input() editing = false;
  @Input() isSaving = false;
  @Input() errorMessage = '';

  @Output() cancelled = new EventEmitter<void>();
  @Output() saved = new EventEmitter<SkillPayload>();

  submit(form: NgForm): void {
    if (form.invalid || this.isSaving) {
      form.control.markAllAsTouched();
      return;
    }
    this.saved.emit({ ...this.draft });
  }
}
