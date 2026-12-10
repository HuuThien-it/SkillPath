import { HttpClient } from '@angular/common/http';
import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

interface Evidence { id: number; title: string; issuer: string | null; issued_on: string | null; media_type: string; }

@Component({
  selector: 'app-evidence',
  imports: [FormsModule],
  template: `
    @if (requestId() && readonly()) {
      <button type="button" (click)="load()" [disabled]="busy()">Xem tệp minh chứng</button>
    } @else {
      <h2>Chứng chỉ và minh chứng</h2>
      <form (ngSubmit)="upload(form)" #form>
        @if (!requestId()) {
          <label>Kỹ năng <select name="skill" [(ngModel)]="selected" required>
            <option [ngValue]="null">Chọn kỹ năng</option>
            @for (skill of skills(); track skill.id) { <option [ngValue]="skill.id">{{ skill.name }}</option> }
          </select></label>
        }
        <label>Tên chứng chỉ <input name="title" maxlength="150" required></label>
        <label>Tổ chức cấp <input name="issuer" maxlength="150"></label>
        <label>Ngày cấp <input name="issuedOn" type="date"></label>
        <label>PDF, JPG hoặc PNG (tối đa 5 MB)
          <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required>
        </label>
        <button type="submit" [disabled]="busy()">Tải lên</button>
      </form>
    }
    @if (busy()) { <p role="status">Đang xử lý…</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (loaded() && !files().length && !error()) { <p>Chưa có tệp minh chứng.</p> }
    @for (file of files(); track file.id) {
      <p>{{ file.title }} {{ file.issuer }} {{ file.issued_on }}
        <button type="button" (click)="download(file)" [disabled]="busy()">Tải xuống</button>
      </p>
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; overflow-wrap: anywhere; }
    form { display: grid; gap: .75rem; }
    label { display: grid; gap: .25rem; }
    input, select { max-width: 100%; min-width: 0; }
    button { justify-self: start; }
  `]
})
export class EvidenceComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly requestId = input<number>();
  readonly skillId = input<number>();
  readonly readonly = input(false);
  readonly skills = input<readonly { id: number; name: string }[]>([]);
  readonly files = signal<Evidence[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  selected: number | null = null;

  ngOnInit(): void {
    if (!this.requestId()) void this.load();
  }

  async load(): Promise<void> { await this.run(() => this.fetch()); }

  async upload(form: HTMLFormElement): Promise<void> {
    const data = new FormData(form);
    const skill = this.skillId() ?? this.selected;
    if (skill === null || skill === undefined) return;
    data.set('skillId', String(skill));
    if (!data.get('issuedOn')) data.delete('issuedOn');
    if (this.requestId()) data.set('requestId', String(this.requestId()));
    await this.run(async () => {
      await firstValueFrom(this.http.post('/api/evidence', data));
      form.reset();
      this.selected = null;
      this.notice.set('Đã lưu minh chứng. Đề xuất vẫn theo quy trình xét duyệt.');
      await this.fetch();
    });
  }

  async download(file: Evidence): Promise<void> {
    await this.run(async () => {
      const blob = await firstValueFrom(this.http.get(`/api/evidence/${file.id}/file`, { responseType: 'blob' }));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `evidence-${file.id}.${file.media_type.split('/')[1]}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  private async fetch(): Promise<void> {
    const request = this.requestId();
    this.files.set(await firstValueFrom(this.http.get<Evidence[]>(
      request ? `/api/evidence?requestId=${request}` : '/api/evidence')));
    this.loaded.set(true);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error: any) {
      const messages: Record<number, string> = { 413: 'File vượt quá 5 MB.', 415: 'Nội dung file không hợp lệ.', 404: 'Không tìm thấy minh chứng hoặc đề xuất.' };
      this.error.set(messages[error?.status] ?? 'Không thể xử lý minh chứng. Hãy thử lại.');
    } finally { this.busy.set(false); }
  }
}
