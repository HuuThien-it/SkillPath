import { HttpClient, HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { KnowledgeLookupComponent } from './knowledge-lookup.component';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription } from 'rxjs';
import { Block, formatAnswer, normalizeTopic } from './copilot-format';
import { CopilotStreamReader, StreamEvent } from './copilot-stream';
import { ChatTurn, chatHistory, validChatQuestion, CHAT_QUESTION_LIMIT } from './copilot-chat';

interface Topic { id: string; label: string; question: string; history?: ChatTurn[]; }
interface Catalog { ready: boolean; model: string; mode: string; topics: Topic[]; chatEnabled: boolean; }
interface Message { id: number; topic: Topic; answer: string; model: string; blocks: Block[]; cached: boolean; elapsedMs: number; firstTextMs: number; }
@Component({
  selector: 'sp-copilot', standalone: true, imports: [NgTemplateOutlet, KnowledgeLookupComponent],
  templateUrl: './copilot.component.html', styleUrl: './copilot.component.css'
})
export class CopilotComponent {
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  @ViewChild('tail') private tail?: ElementRef<HTMLElement>;
  private request?: Subscription;
  private frame = 0;
  private sequence = 0;
  readonly catalog = signal<Catalog | null>(null);
  readonly messages = signal<Message[]>([]);
  readonly loading = signal(false);
  readonly pending = signal<Topic | null>(null);
  readonly partial = signal('');
  readonly lastTopic = signal<Topic | null>(null);
  readonly error = signal('');
  readonly feedback = signal('');
  readonly mode = signal<'chat' | 'knowledge'>('chat');
  readonly query = signal('');
  readonly draft = signal('');
  readonly confirmed = signal(false);
  readonly questionLimit = CHAT_QUESTION_LIMIT;
  readonly canSend = computed(() => !!this.catalog()?.ready && !!this.catalog()?.chatEnabled && this.confirmed() && !this.pending() && validChatQuestion(this.draft()));
  readonly topics = computed(() => {
    const q=normalizeTopic(this.query());
    return (this.catalog()?.topics ?? []).filter(t=>!q||normalizeTopic(t.label+' '+t.question).includes(q));
  });
  constructor() {
    this.destroy.onDestroy(()=> { this.request?.unsubscribe(); cancelAnimationFrame(this.frame); });
    this.load();
  }
  private scroll(): void {
    cancelAnimationFrame(this.frame);
    this.frame=requestAnimationFrame(()=>this.tail?.nativeElement.scrollIntoView({block:'nearest',behavior:'instant'}));
  }
  load(): void {
    if (this.loading() || this.pending()) return;
    this.loading.set(true); this.error.set('');
    this.http.get<Catalog>('/api/ai/copilot').pipe(takeUntilDestroyed(this.destroy),
      finalize(() => this.loading.set(false))).subscribe({
      next: c => this.catalog.set(c), error: () => this.error.set('Không tải được cấu hình Copilot. Vui lòng thử lại.')
    });
  }
  submitChat(): void {
    if (!this.canSend()) return;
    const question = this.draft().trim();
    const history = chatHistory(this.messages().filter(m => m.topic.id === 'free-chat')
      .map(m => ({question: m.topic.question, answer: m.answer})));
    this.draft.set('');
    this.ask({id:'free-chat', label:'Chat demo', question, history});
  }
  onChatKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); this.submitChat();
    }
  }
  ask(topic: Topic, refresh = false): void {
    const free = topic.id === 'free-chat';
    const allowed = free ? (this.catalog()?.chatEnabled && this.confirmed() && validChatQuestion(topic.question) ? topic : undefined)
      : this.catalog()?.topics.find(t=>t.id===topic.id);
    if (!this.catalog()?.ready || this.pending() || !allowed) return;
    this.pending.set(allowed); this.lastTopic.set(allowed); this.error.set(''); this.feedback.set(''); this.query.set(''); this.scroll();
    const started = performance.now();
    const reader = new CopilotStreamReader();
    this.partial.set('');
    let first = -1;
    let terminal: Extract<StreamEvent, {type:'done'}> | undefined;
    let failure = 0;
    const consume = (cumulative: string): void => {
      for (const event of reader.read(cumulative)) {
        if (event.type === 'delta') {
          if (event.text && first < 0) first = performance.now() - started;
          this.partial.update(text => text + event.text);
        } else if (event.type === 'done') terminal = event;
        else failure = event.status;
      }
      this.scroll();
    };
    const endpoint = free ? '/api/ai/copilot/chat/stream' : '/api/ai/copilot/stream';
    const body = free ? {question: allowed.question, history: allowed.history ?? [], confirmed: true} : {topicId:allowed.id, refresh};
    this.request = this.http.post(endpoint, body, {
      observe:'events', responseType:'text', reportProgress:true, headers:{Accept:'text/event-stream'}
    }).pipe(takeUntilDestroyed(this.destroy), finalize(() => {this.pending.set(null);this.partial.set('');})).subscribe({
      next: event => {
        try {
          if (event.type === HttpEventType.DownloadProgress && event.partialText !== undefined) consume(event.partialText);
          if (event.type === HttpEventType.Response) {
            consume(event.body ?? '');
            const answer=this.partial();
            if (failure) this.showError(failure);
            else if (!terminal || !reader.complete() || !answer.trim() || first < 0) this.showError(502);
            else this.messages.update(items => [...items.slice(-19), {id:++this.sequence,topic:allowed,answer,model:terminal!.model,
              blocks:formatAnswer(answer),cached:terminal!.cached,elapsedMs:Math.max(0,Math.round(performance.now()-started)),firstTextMs:Math.max(0,Math.round(first))}]);
            this.scroll();
          }
        } catch { this.showError(502); this.request?.unsubscribe(); }
      },
      error: (e: HttpErrorResponse) => this.showError(e.status)
    });
  }
  private showError(status: number): void {
    this.error.set(status === 400 ? 'Câu hỏi hoặc ngữ cảnh không hợp lệ, quá dài hoặc có dấu hiệu chứa thông tin nhạy cảm. Hãy dùng ví dụ giả lập và bắt đầu hội thoại mới nếu cần.' :
      status === 429 ? 'Đã đạt giới hạn tạm thời. Thử lại sau một phút.' :
      status === 504 ? 'Gemini phản hồi quá thời gian chờ. Yêu cầu có thể đã dùng quota.' :
      status === 503 ? 'Gemini chưa sẵn sàng hoặc đang quá tải. Kiểm tra cấu hình Backend.' :
      status === 403 ? 'Chủ đề không thuộc phạm vi quyền của bạn hoặc chat demo chưa được bật.' :
      status === 502 ? 'Gemini chưa hoàn tất câu trả lời. Nội dung dở dang không được lưu.' : 'Không nhận được câu trả lời. Vui lòng thử lại.');
    this.scroll();
  }
  stop(): void { if(this.pending()) {this.request?.unsubscribe();this.pending.set(null);this.partial.set('');this.feedback.set('Đã ngắt luồng trên trình duyệt. Gemini có thể vẫn xử lý yêu cầu và tính quota.');} }
  async copy(message: Message): Promise<void> {
    try { await navigator.clipboard.writeText(message.answer); this.feedback.set('Đã sao chép câu trả lời.'); }
    catch { this.feedback.set('Không thể sao chép tự động. Hãy chọn văn bản và sao chép thủ công.'); }
  }
  clear(): void { if (!this.pending()) {this.messages.set([]);this.lastTopic.set(null);this.error.set('');this.feedback.set('');this.query.set('');this.draft.set('');this.confirmed.set(false);} }
}
