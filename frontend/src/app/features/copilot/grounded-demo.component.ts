import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription, timeout } from 'rxjs';
import { DEMO_QUESTIONS, DemoId, DemoResult, demoRequest, parseDemoResult } from './grounded-demo';

@Component({
  selector: 'sp-grounded-demo', standalone: true,
  template: `
    <section class="demo" aria-labelledby="demo-heading">
      <div class="heading"><div><small>SKILLPATH · GROUNDED AI LAB</small><h2 id="demo-heading">Giải thích ví dụ bằng Gemini</h2></div><span class="tag">Demo giả lập</span></div>
      <p class="notice">Chỉ hai ví dụ cố định được hỗ trợ. Backend gửi câu hỏi và ví dụ giả lập do hệ thống chọn, không gửi câu hỏi tra cứu, SRS, lịch sử chat hoặc hồ sơ nhân viên. Câu trả lời AI có thể sai.</p>
      <div class="choices" role="group" aria-label="Ví dụ giả lập">
        @for (q of questions; track q.id) {
          <button class="choice" type="button" [attr.aria-pressed]="selected() === q.id" [disabled]="loading()" (click)="choose(q.id)"><strong>{{ q.label }}</strong><span>{{ q.question }}</span></button>
        }
      </div>
      <label class="consent"><input type="checkbox" [checked]="confirmed()" [disabled]="loading()" (change)="confirmed.set($any($event.target).checked)"/><span>Tôi đồng ý gửi ví dụ giả lập cố định đến Gemini.</span></label>
      <div class="actions"><button type="button" class="secondary" (click)="clear()">{{ loading() ? 'Dừng chờ' : 'Xóa kết quả' }}</button><button type="button" class="primary" [disabled]="!canRun()" (click)="run()">{{ loading() ? 'Đang tạo giải thích…' : 'Giải thích bằng Gemini' }}</button></div>
      @if (loading()) { <p role="status">Đang chờ Gemini trả lời đầy đủ…</p> }
      @if (error()) { <p class="notice" role="alert">{{ error() }}</p> }
      @if (result(); as data) {
        <div class="result" aria-live="polite">
          <p class="notice">{{ data.notice }}</p>
          @if (data.status === 'DEMO_ANSWER') {
            <h3>Giải thích do AI sinh ra</h3><p class="answer">{{ data.answer }}</p>
            @for (source of data.sources; track source.id) {
              <article><small>NGUỒN GIẢ LẬP DO BACKEND CUNG CẤP</small><h3>{{ source.title }}</h3><p class="answer">{{ source.excerpt }}</p><span class="meta">{{ source.id }} · {{ source.version }}</span></article>
            }
          }
        </div>
      }
      <small>Không phải quy tắc nghiệp vụ đã xác minh. Dừng chờ chỉ hủy yêu cầu ở trình duyệt, không bảo đảm hủy xử lý tại nhà cung cấp.</small>
    </section>`,
  styles: [`
    :host{display:block;margin-top:16px;min-width:0;color:var(--sp-text,#282043)}
    .demo{display:grid;gap:15px;border:1px solid var(--sp-control-border,#ded6ee);border-radius:18px;padding:clamp(14px,3vw,24px);background:var(--sp-surface,#fff);overflow-wrap:anywhere}
    .heading,.actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between}h2,h3,p{margin:0}h2{font-size:clamp(20px,3vw,26px)}h3{font-size:15px}.heading small,article small{color:var(--sp-link,#6949d9);font-weight:750;letter-spacing:.8px}.tag{border:1px solid var(--sp-control-border,#ded6ee);padding:6px 10px;border-radius:20px;font-size:12px}.notice{padding:12px;border-left:3px solid var(--sp-link,#6949d9);background:color-mix(in srgb,var(--sp-surface,#fff) 94%,var(--sp-link,#6949d9));border-radius:8px;font-size:13px;line-height:1.6}
    .choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.choice{display:grid;text-align:left;gap:6px;padding:14px;border:1px solid var(--sp-control-border,#ded6ee);background:var(--sp-surface,#fff);color:inherit;border-radius:12px;transition:border-color .2s,box-shadow .2s}.choice[aria-pressed=true]{border-color:#9275ef;box-shadow:inset 0 0 0 1px #9275ef;background:color-mix(in srgb,var(--sp-surface,#fff) 92%,#9275ef)}.choice span{font-size:13px;font-weight:400}.consent{display:flex;align-items:flex-start;gap:9px;font-size:13px;line-height:1.5}.consent input{accent-color:#6742d7;flex:none;margin-top:3px}.actions{justify-content:flex-end}button{font:inherit;font-weight:650;cursor:pointer;min-height:42px}button:disabled{opacity:.55;cursor:not-allowed}button:focus-visible,input:focus-visible{outline:2px solid #9275ef;outline-offset:3px}.primary,.secondary{border:1px solid var(--sp-control-border,#ded6ee);padding:9px 14px;border-radius:11px;background:var(--sp-surface,#fff);color:inherit}.primary{background:linear-gradient(115deg,#5630cf,#7046dc);color:white;border-color:#6742d7}.result,article{display:grid;gap:10px;min-width:0}article{padding:14px;border:1px solid var(--sp-control-border,#ded6ee);border-radius:12px}.answer{white-space:pre-wrap;line-height:1.7;font-size:14px}.meta,small{font-size:12px}.meta{opacity:.8}@media(max-width:480px){.choices{grid-template-columns:1fr}.actions button{flex:1}}@media(prefers-reduced-motion:reduce){.choice{transition:none}}
  `]
})
export class GroundedDemoComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private request?: Subscription;
  readonly questions = DEMO_QUESTIONS;
  readonly selected = signal<DemoId>('demo-gap-01');
  readonly confirmed = signal(false);
  readonly loading = signal(false);
  readonly result = signal<DemoResult | null>(null);
  readonly error = signal('');
  readonly canRun = computed(() => this.confirmed() && !this.loading());
  choose(id: DemoId): void { if (this.loading()) return; this.clear(); this.selected.set(id); }
  clear(): void { this.request?.unsubscribe(); this.result.set(null); this.error.set(''); this.confirmed.set(false); this.loading.set(false); }
  run(): void {
    if (!this.canRun()) return;
    const id = this.selected();
    const body = demoRequest(id, this.confirmed());
    this.confirmed.set(false); this.result.set(null); this.error.set(''); this.loading.set(true);
    this.request = this.http.post<unknown>('/api/ai/knowledge/demo-answer', body).pipe(
      timeout(110000), takeUntilDestroyed(this.destroy), finalize(() => this.loading.set(false))
    ).subscribe({next: value => {
      try { this.result.set(parseDemoResult(value, id)); }
      catch { this.error.set('Phản hồi demo không hợp lệ. Không hiển thị câu trả lời.'); }
    }, error: (e: unknown) => {
      const status = e instanceof HttpErrorResponse ? e.status : 0;
      this.error.set(status === 401 ? 'Phiên đăng nhập đã hết hạn.' : status === 403 ? 'Demo chưa bật hoặc bạn không có quyền.' : status === 503 ? 'Gemini chưa được cấu hình hoặc chat demo chưa bật.' : status === 429 ? 'Đã đạt giới hạn yêu cầu. Hãy thử lại sau.' : status === 400 ? 'Yêu cầu demo không hợp lệ.' : 'Không nhận được câu trả lời hoàn chỉnh. Hãy thử lại.');
    }});
  }
}
