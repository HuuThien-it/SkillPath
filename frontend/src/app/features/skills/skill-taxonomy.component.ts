import { HttpClient } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

interface Definition { code: string; label: string; description: string; }

@Component({
  selector: 'app-skill-taxonomy',
  imports: [FormsModule],
  template: `
    <details (toggle)="load($event)">
      <summary>{{ editable() ? 'Loại kỹ năng và mô tả cấp độ' : 'Hướng dẫn cấp độ 1–5' }}</summary>
      @if (busy()) { <p role="status">Đang tải…</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (editable()) {
        @for (row of definitions(); track row.code) {
          <form class="sp-form-layout" (ngSubmit)="save(row)">
            <label>{{ row.code.length === 1 ? 'Nhãn cấp ' + row.code : 'Nhãn loại ' + row.code }}
              <input name="label" [(ngModel)]="row.label" maxlength="120" required>
            </label>
            <label>Mô tả <input name="description" [(ngModel)]="row.description" maxlength="500"></label>
            <div class="sp-actions">
              <button class="sp-button" type="submit" [disabled]="busy() || !row.label.trim()">Lưu {{ row.code }}</button>
            </div>
          </form>
        }
      } @else {
        <dl>
          @for (row of definitions(); track row.code) {
            @if (row.code.length === 1) {
              <dt>{{ row.code }}/5 · {{ row.label }}</dt><dd>{{ row.description || 'Chưa có mô tả.' }}</dd>
            }
          }
        </dl>
      }
    </details>
  `
})
export class SkillTaxonomyComponent {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/skill-taxonomy';
  readonly editable = input(false);
  readonly definitions = signal<Definition[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  async load(event: Event): Promise<void> {
    if (!(event.target instanceof HTMLDetailsElement) || !event.target.open || this.busy() || this.definitions().length) return;
    this.busy.set(true);
    this.error.set('');
    try { this.definitions.set(await firstValueFrom(this.http.get<Definition[]>(this.endpoint))); }
    catch { this.error.set('Không thể tải hướng dẫn cấp độ.'); }
    finally { this.busy.set(false); }
  }

  async save(row: Definition): Promise<void> {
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
