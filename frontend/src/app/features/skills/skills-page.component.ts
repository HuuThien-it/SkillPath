import { ModalDirective } from '../../shared/modal.directive';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { Skill, SkillCategory, SkillPayload } from '../../core/models/skill.model';
import { SkillService } from '../../core/services/skill.service';
import { SkillFormComponent } from './skill-form/skill-form.component';

type CategoryFilter = SkillCategory | 'ALL';

import { SkillTaxonomyComponent } from './skill-taxonomy.component';

@Component({
  selector: 'app-skills-page',
  standalone: true,
  imports: [CommonModule, FormsModule, SkillFormComponent, ModalDirective, SkillTaxonomyComponent],
  templateUrl: './skills-page.component.html'
})
export class SkillsPageComponent implements OnInit {
  private readonly skillService = inject(SkillService);
  readonly auth = inject(AuthService);
  readonly skills = signal<Skill[]>([]);
  readonly searchText = signal('');
  readonly selectedCategory = signal<CategoryFilter>('ALL');
  readonly isLoading = signal(true);
  readonly isSaving = signal(false);
  readonly errorMessage = signal('');
  readonly formError = signal('');
  readonly noticeMessage = signal('');
  readonly demoWritesEnabled = computed(() => this.auth.canManageSkills());
  readonly formVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<Skill | null>(null);
  draft: SkillPayload = this.emptyDraft();

  readonly filteredSkills = computed(() => {
    const q = this.searchText().trim().toLocaleLowerCase('vi');
    const category = this.selectedCategory();
    return this.skills().filter(s =>
      (category === 'ALL' || s.category === category) &&
      (!q || `${s.name} ${s.code} ${s.description ?? ''}`.toLocaleLowerCase('vi').includes(q))
    );
  });

  ngOnInit(): void { this.refresh(); }

  refresh(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.skillService.getSkills().subscribe({
      next: skills => { this.skills.set(skills); this.isLoading.set(false); },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Không tải được danh mục. Kiểm tra Spring Boot và MySQL.');
      }
    });
  }

  selectCategory(category: CategoryFilter): void { this.selectedCategory.set(category); }
  onSearch(value: string): void { this.searchText.set(value); }
  openCreate(): void {
    if (!this.demoWritesEnabled()) return;
    this.draft = this.emptyDraft();
    this.editingId.set(null);
    this.formError.set('');
    this.formVisible.set(true);
  }

  openEdit(skill: Skill): void {
    if (!this.demoWritesEnabled()) return;
    this.draft = {
      code: skill.code,
      name: skill.name,
      category: skill.category,
      description: skill.description ?? ''
    };
    this.editingId.set(skill.id);
    this.formError.set('');
    this.formVisible.set(true);
  }

  closeForm(): void {
    if (this.isSaving()) return;
    this.formVisible.set(false);
  }

  submitSkill(draft: SkillPayload): void {
    if (this.isSaving() || !this.demoWritesEnabled()) return;

    this.isSaving.set(true);
    this.formError.set('');
    const payload: SkillPayload = {
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      category: draft.category,
      description: draft.description.trim()
    };
    const editingId = this.editingId();
    const request = editingId === null
      ? this.skillService.createSkill(payload)
      : this.skillService.updateSkill(editingId, payload);

    request.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.formVisible.set(false);
        this.noticeMessage.set(editingId === null ? 'Đã thêm kỹ năng vào MySQL.' : 'Đã cập nhật kỹ năng trong MySQL.');
        this.refresh();
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving.set(false);
        this.formError.set(this.errorToMessage(error));
      }
    });
  }

  askDelete(skill: Skill): void {
    if (!this.demoWritesEnabled()) return;
    this.pendingDelete.set(skill);
  }

  cancelDelete(): void {
    if (this.isSaving()) return;
    this.pendingDelete.set(null);
  }

  deleteSkill(): void {
    const skill = this.pendingDelete();
    if (!skill || !this.demoWritesEnabled() || this.isSaving()) return;
    this.isSaving.set(true);
    this.errorMessage.set('');
    this.skillService.deactivateSkill(skill.id).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.pendingDelete.set(null);
        this.noticeMessage.set(`Đã ngừng hoạt động kỹ năng “${skill.name}”. Dữ liệu vẫn còn trong MySQL.`);
        this.refresh();
      },
      error: (error: HttpErrorResponse) => {
        this.isSaving.set(false);
        this.pendingDelete.set(null);
        this.errorMessage.set(this.errorToMessage(error));
      }
    });
  }

  private errorToMessage(error: HttpErrorResponse): string {
    if (error.status === 0) return 'Không thể kết nối Spring Boot. Kiểm tra backend cổng 8080.';
    if (error.status === 404) return 'Chức năng chỉnh sửa hiện chưa sẵn sàng. Vui lòng kiểm tra cấu hình máy chủ.';
    if (error.status === 403) return 'Tài khoản không có quyền thực hiện thao tác này.';
    if (typeof error.error?.message === 'string') return error.error.message;
    if (typeof error.error?.detail === 'string') return error.error.detail;
    if (error.status === 409) return 'Mã kỹ năng bị trùng hoặc dữ liệu đang có xung đột.';
    return `Thao tác thất bại (HTTP ${error.status}). Vui lòng kiểm tra log Spring Boot.`;
  }

  private emptyDraft(): SkillPayload {
    return { code: '', name: '', category: 'TECHNICAL', description: '' };
  }

  trackSkill(_index: number, skill: Skill): number {
    return skill.id;
  }

}
