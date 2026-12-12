import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { SkillLevelGuideComponent, TaxonomyDefinition } from '../../shared/skill-level-guide.component';

@Component({
  selector: 'app-skill-taxonomy',
  imports: [FormsModule, SkillLevelGuideComponent],
  template: `
    <sp-skill-level-guide [editable]="editable()" [levels]="levels()" (opened)="load()">
      @if (busy()) { <p role="status">Đang tải…</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (loadError()) {
        <p role="alert">Không thể tải hướng dẫn cấp độ.</p>
        <button class="sp-button" type="button" (click)="load()">Thử lại</button>
      }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (editable()) {
        @for (row of definitions(); track row.code) {
          <form class="sp-form-layout taxonomy-edit" (ngSubmit)="save(row)">
            <label>{{ row.code.length === 1 ? 'Nhãn cấp ' + row.code : 'Nhãn loại ' + row.code }}
              <input name="label" [(ngModel)]="row.label" maxlength="120" required>
            </label>
            <label>Mô tả <input name="description" [(ngModel)]="row.description" maxlength="500"></label>
            <div class="sp-actions">
              <button class="sp-button" type="submit" [disabled]="busy() || !row.label.trim()">Lưu {{ row.code }}</button>
            </div>
          </form>
        }
      }
    </sp-skill-level-guide>
  `,
  styles: [` .taxonomy-edit { padding-block: .65rem; border-block-end: 1px solid var(--sp-border); }`]
})
export class SkillTaxonomyComponent {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/skill-taxonomy';
  readonly editable = input(false);
  readonly definitions = signal<TaxonomyDefinition[]>([]);
  readonly levels = computed(() => this.definitions().filter(definition => /^[1-5]$/.test(definition.code)));
  readonly loadError = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  async load(): Promise<void> {
    if (this.busy() || this.definitions().length) return;
    this.loadError.set(false);
    this.busy.set(true);
    this.error.set('');
    try { this.definitions.set(await firstValueFrom(this.http.get<TaxonomyDefinition[]>(this.endpoint))); }
    catch { this.loadError.set(true); }
    finally { this.busy.set(false); }
  }

  async save(row: TaxonomyDefinition): Promise<void> {
    if (this.busy() || !row.label.trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await firstValueFrom(this.http.put<void>(this.endpoint + '/' + row.code,
        { label: row.label.trim(), description: row.description.trim() }));
      this.notice.set('Đã lưu mô tả danh mục.');
    } catch { this.error.set('Không thể lưu mô tả danh mục.'); }
    finally { this.busy.set(false); }
  }
}
