import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { proposalStatus } from '../hr/hr-api';

interface Evidence {
  id: number; title: string; issuer: string | null; issued_on: string | null; media_type: string;
  skill_id: number; request_id: number | null; review_status: string | null;
}
interface Proposal { id: number; skillId: number; skillName: string; }

@Component({
  selector: 'app-evidence',
  imports: [FormsModule],
  template: `
    @if (requestId() && (readonly() || !editable())) {
      <button class="sp-button evidence-open" type="button" (click)="load()" [disabled]="busy()">Xem tệp minh chứng</button>
    } @else {
      @if (standalonePage()) { <h1>Chứng chỉ và minh chứng</h1> }
      @else { <h3>Chứng chỉ và minh chứng</h3> }
      <form (ngSubmit)="upload(form)" #form>
        @if (!requestId()) {
          <label>Kỹ năng <select name="skill" [(ngModel)]="selected" (ngModelChange)="targetRequest = null" required>
            <option [ngValue]="null">Chọn kỹ năng</option>
            @for (skill of skills(); track skill.id) { <option [ngValue]="skill.id">{{ skill.name }}</option> }
          </select></label>
        }
        @if (standalonePage() && matchingProposals(selected).length) {
          <label>Đề xuất chờ Manager <select name="targetRequest" [(ngModel)]="targetRequest">
            <option [ngValue]="null">Lưu riêng</option>
            @for (proposal of matchingProposals(selected); track proposal.id) {
              <option [ngValue]="proposal.id">{{ proposal.skillName }} · #{{ proposal.id }}</option>
            }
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
    @if (standalonePage() && files().length) {
      <div class="evidence-filters">
        <label>Tìm chứng chỉ <input type="search" [ngModel]="query()" (ngModelChange)="query.set($event)"></label>
        <label>Kỹ năng <select [ngModel]="skillFilter()" (ngModelChange)="skillFilter.set($event)">
          <option [ngValue]="null">Tất cả</option>
          @for (id of fileSkillIds(); track id) { <option [ngValue]="id">{{ skillName(id) }}</option> }
        </select></label>
        <label>Trạng thái <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)">
          <option value="">Tất cả</option><option value="UNLINKED">Chưa liên kết</option>
          @for (status of statuses; track status) { <option [value]="status">{{ labels[status] }}</option> }
        </select></label>
      </div>
    }
    @if (loaded() && !shown().length && !error()) { <p>Không có tệp minh chứng phù hợp.</p> }
    @for (file of shown(); track file.id) {
      <article>
        <p><strong>{{ file.title }}</strong> {{ file.issuer }} {{ file.issued_on }}</p>
        @if (standalonePage()) {
          <p>{{ skillName(file.skill_id) }} · {{ file.review_status ? labels[file.review_status] : 'Chưa liên kết' }}</p>
          @if (!file.request_id && matchingProposals(file.skill_id).length) {
            <label>Liên kết đề xuất <select [(ngModel)]="links[file.id]">
              <option [ngValue]="undefined">Chọn đề xuất</option>
              @for (proposal of matchingProposals(file.skill_id); track proposal.id) {
                <option [ngValue]="proposal.id">{{ proposal.skillName }} · #{{ proposal.id }}</option>
              }
            </select></label>
            <button type="button" [disabled]="busy() || !links[file.id]" (click)="link(file.id)">Liên kết</button>
          }
        }
        <button type="button" (click)="download(file)" [disabled]="busy()">Tải xuống</button>
      </article>
    }
  `,
  styles: [`
    :host { display: block; min-width: 0; overflow-wrap: anywhere; }
    form { display: grid; gap: .75rem; }
    .evidence-filters { display: flex; flex-wrap: wrap; gap: .75rem; margin-block: 1rem; }
    article { border-top: 1px solid var(--sp-border, #ddd6fe); padding: .75rem 0; }
    label { display: grid; gap: .25rem; }
    input, select { max-width: 100%; min-width: 0; }
    button { justify-self: start; }
    .evidence-open { white-space: nowrap; }
  `]
})
export class EvidenceComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly requestId = input<number>();
  readonly skillId = input<number>();
  readonly readonly = input(false);
  readonly editable = input(true);
  readonly standalonePage = input(false);
  readonly proposals = input<Proposal[]>([]);
  readonly query = signal('');
  readonly skillFilter = signal<number | null>(null);
  readonly statusFilter = signal('');
  readonly labels = proposalStatus;
  readonly statuses = Object.keys(proposalStatus);
  readonly fileSkillIds = computed(() => [...new Set(this.files().map(file => file.skill_id))]);
  readonly shown = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('vi');
    return this.files().filter(file => (!query || [file.title, file.issuer].some(text => text?.toLocaleLowerCase('vi').includes(query)))
      && (this.skillFilter() === null || this.skillFilter() === file.skill_id)
      && (!this.statusFilter() || this.statusFilter() === (file.review_status ?? 'UNLINKED')));
  });
  readonly skills = input<readonly { id: number; name: string }[]>([]);
  readonly files = signal<Evidence[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  selected: number | null = null;
  targetRequest: number | null = null;
  links: Record<number, number | undefined> = {};

  skillName(id: number): string { return this.skills().find(skill => skill.id === id)?.name ?? 'Kỹ năng #' + id; }

  matchingProposals(skillId: number | null): Proposal[] {
    return this.proposals().filter(proposal => proposal.skillId === skillId);
  }

  async link(id: number): Promise<void> {
    const requestId = this.links[id];
    if (!requestId) return;
    await this.run(async () => {
      await firstValueFrom(this.http.put('/api/evidence/' + id + '/request', null, {params: {requestId}}));
      this.notice.set('Đã liên kết minh chứng.');
      await this.fetch();
    });
  }

  ngOnInit(): void {
    if (!this.readonly() && (!this.requestId() || this.editable())) void this.load();
  }

  async load(): Promise<void> { await this.run(() => this.fetch()); }

  async upload(form: HTMLFormElement): Promise<void> {
    const data = new FormData(form);
    const skill = this.skillId() ?? this.selected;
    if (skill === null || skill === undefined) return;
    data.set('skillId', String(skill));
    if (!data.get('issuedOn')) data.delete('issuedOn');
    const request = this.requestId() ?? this.targetRequest;
    if (request) data.set('requestId', String(request));
    await this.run(async () => {
      await firstValueFrom(this.http.post('/api/evidence', data));
      form.reset();
      this.selected = null;
      this.targetRequest = null;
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
      const messages: Record<number, string> = { 413: 'File vượt quá 5 MB.', 415: 'Nội dung file không hợp lệ.', 404: 'Không tìm thấy minh chứng hoặc đề xuất.', 409: 'Minh chứng đã được liên kết hoặc đề xuất đã được xét duyệt.' };
      this.error.set(messages[error?.status] ?? 'Không thể xử lý minh chứng. Hãy thử lại.');
    } finally { this.busy.set(false); }
  }
}
