import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription, timeout } from 'rxjs';
import { GroundedDemoComponent } from './grounded-demo.component';
import { KnowledgeLookup, KNOWLEDGE_QUESTION_LIMIT, parseKnowledgeLookup, validKnowledgeQuestion } from './knowledge-lookup';

@Component({
  selector: 'sp-knowledge-lookup', standalone: true, imports: [GroundedDemoComponent],
  template: `
    <section class="lookup" aria-labelledby="knowledge-heading">
      <div class="heading"><div><small>SKILLPATH · KNOWLEDGE BASE</small><h2 id="knowledge-heading">Tra cứu kiến thức SkillPath</h2></div><span class="local">Cục bộ · Không dùng Gemini</span></div>
      <p class="notice">Tìm đoạn tài liệu nghiệp vụ phù hợp với vai trò của bạn. Kết quả là tài liệu tham khảo, không phải câu trả lời đã xác minh hoặc dữ liệu nhân viên hiện tại. Không nhập thông tin cá nhân hay bí mật.</p>
      <form (submit)="submit($event)">
        <label for="knowledge-question">Bạn muốn tìm hiểu nghiệp vụ nào?</label>
        <textarea id="knowledge-question" rows="3" [attr.maxlength]="limit" [value]="draft()" (input)="draft.set($any($event.target).value)" [disabled]="loading()" placeholder="Ví dụ: Quy trình xét duyệt kỹ năng như thế nào?"></textarea>
        <div class="actions"><small>{{ draft().length }}/{{ limit }}</small><button type="button" class="secondary" (click)="clear()" [disabled]="!draft() && !result() && !error() && !loading()">{{ loading() ? 'Hủy tra cứu' : 'Xóa' }}</button><button type="submit" [disabled]="!canSearch()">{{ loading() ? 'Đang tra cứu…' : 'Tra cứu tài liệu' }}</button></div>
      </form>
      @if(loading()) { <p role="status">Đang tìm tài liệu trong phạm vi được phép…</p> }
      @if(error()) { <p role="alert" class="notice">{{ error() }}</p> }
      @if(result(); as data) {
        <div aria-live="polite" class="results">
          <p class="searched">Đã tra cứu: {{ submitted() }}</p>
          <p class="notice">{{ data.notice }}</p>
          @if(data.status === 'NO_MATCH') { <p>Hãy thử diễn đạt rõ chủ đề nghiệp vụ hoặc sử dụng một thuật ngữ khác.</p> }
          @else {
            <h3>{{ data.references.length }} tài liệu tham khảo</h3>
            @for(ref of data.references; track ref.id) {
              <article>
                <h4>{{ ref.title }}</h4><p class="excerpt">{{ ref.excerpt }}</p>
                <div class="source"><strong>Nguồn gốc bản tóm tắt</strong><span>{{ ref.source }}</span><span>{{ ref.section }}</span><small>{{ ref.corpusVersion }} · {{ ref.sourceCommit.slice(0,7) }}</small></div>
              </article>
            }
            <small>Nội dung được tóm tắt trong kho kiến thức; nguồn ghi lại tài liệu gốc và phiên bản, không phải trích nguyên văn SRS.</small>
          }
        </div>
      }
    </section>
    <sp-grounded-demo />`,
  styles: [`
    :host{display:block;min-width:0;color:var(--sp-text,#282043)}
    .lookup{display:grid;gap:16px;min-width:0;overflow-wrap:anywhere;border:1px solid var(--sp-control-border,#ded6ee);border-radius:18px;background:var(--sp-surface,#fff);padding:clamp(14px,3vw,24px)}
    .heading,.actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between}h2,h3,h4,p{margin:0}h2{font-size:clamp(20px,3vw,26px)}h3{font-size:16px}h4{font-size:15px;color:var(--sp-link,#6949d9)}small{font-size:12px}.heading small{font-weight:750;letter-spacing:1px;color:var(--sp-link,#6949d9)}.local{font-size:12px;border:1px solid var(--sp-control-border,#ded6ee);border-radius:20px;padding:6px 10px}.notice{font-size:13px;line-height:1.6;padding:12px;border-left:3px solid var(--sp-link,#6949d9);background:color-mix(in srgb,var(--sp-surface,#fff) 94%,var(--sp-link,#6949d9));border-radius:8px}
    form,.results,article,.source{display:grid;gap:10px;min-width:0}label{font-weight:700;font-size:14px}textarea{box-sizing:border-box;width:100%;min-width:0;resize:vertical;padding:12px;border-radius:10px;border:1px solid var(--sp-control-border,#ded6ee);background:var(--sp-surface,#fff);color:inherit;font:inherit}button{font:inherit;border:1px solid #6742d7;background:#6742d7;color:white;padding:10px 14px;border-radius:10px;cursor:pointer}.secondary{background:var(--sp-surface,#fff);color:inherit;border-color:var(--sp-control-border,#ded6ee)}button:disabled{opacity:.55;cursor:not-allowed}button:focus-visible,textarea:focus-visible{outline:2px solid var(--sp-link,#6949d9);outline-offset:2px}.actions small{margin-right:auto}article{padding:14px;border:1px solid var(--sp-control-border,#ded6ee);border-radius:12px}.excerpt{white-space:pre-wrap;line-height:1.7;font-size:14px}.source{gap:4px;border-top:1px solid var(--sp-control-border,#ded6ee);padding-top:10px;font-size:12px}.searched{font-weight:600;font-size:14px}
  `]
})
export class KnowledgeLookupComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private request?: Subscription;
  readonly draft = signal('');
  readonly submitted = signal('');
  readonly result = signal<KnowledgeLookup | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly limit = KNOWLEDGE_QUESTION_LIMIT;
  readonly canSearch = computed(() => !this.loading() && validKnowledgeQuestion(this.draft()));
  submit(event: Event): void {
    event.preventDefault();
    if (!this.canSearch()) return;
    const question = this.draft().trim();
    this.submitted.set(question); this.result.set(null); this.error.set(''); this.loading.set(true);
    this.request = this.http.post<unknown>('/api/ai/knowledge/search', {question}).pipe(
      timeout(15000), takeUntilDestroyed(this.destroy), finalize(() => this.loading.set(false))
    ).subscribe({
      next: value => {
        try { this.result.set(parseKnowledgeLookup(value)); }
        catch { this.error.set('Dữ liệu tra cứu không hợp lệ. Vui lòng thử lại.'); }
      },
      error: (e: unknown) => this.error.set(e instanceof HttpErrorResponse && e.status === 401 ? 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' :
        e instanceof HttpErrorResponse && e.status === 403 ? 'Bạn không có quyền tra cứu.' :
        e instanceof HttpErrorResponse && e.status === 400 ? 'Câu hỏi không hợp lệ.' : 'Không thể tra cứu tài liệu. Kiểm tra Backend và thử lại.')
    });
  }
  clear(): void {
    this.request?.unsubscribe(); this.draft.set(''); this.submitted.set(''); this.result.set(null); this.error.set(''); this.loading.set(false);
  }
}
