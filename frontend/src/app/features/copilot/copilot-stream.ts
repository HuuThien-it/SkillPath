export type StreamEvent =
  | {type: 'delta'; text: string}
  | {type: 'done'; model: string; cached: boolean; elapsedMs: number; firstTextMs: number}
  | {type: 'error'; status: number};

// Angular progress partialText is cumulative. Decode only complete SSE frames.
export class CopilotStreamReader {
  private offset = 0;
  private pending = '';
  private ended = false;
  private size = 0;
  read(cumulative: string): StreamEvent[] {
    if (cumulative.length < this.offset || cumulative.length > 1048576) throw new Error('Invalid stream size');
    this.pending += cumulative.slice(this.offset);
    this.offset = cumulative.length;
    const result: StreamEvent[] = [];
    for (;;) {
      const boundary = /\r?\n\r?\n/.exec(this.pending);
      if (!boundary) break;
      const frame = this.pending.slice(0, boundary.index);
      this.pending = this.pending.slice(boundary.index + boundary[0].length);
      if (!frame.trim() || frame.startsWith(':')) continue;
      if (this.ended || !frame.startsWith('data: ')) throw new Error('Unexpected event');
      const e = JSON.parse(frame.slice(6)) as StreamEvent;
      if (e.type === 'delta' && typeof e.text === 'string') {
        this.size += e.text.length;
        if (this.size > 12000) throw new Error('Output too long');
      } else if (e.type === 'done' && typeof e.model === 'string' && typeof e.cached === 'boolean'
                 && Number.isFinite(e.elapsedMs) && e.elapsedMs >= 0 && Number.isFinite(e.firstTextMs) && e.firstTextMs >= 0) {
        this.ended = true;
      } else if (e.type === 'error' && Number.isInteger(e.status) && e.status >= 400 && e.status <= 599) {
        this.ended = true;
      } else throw new Error('Invalid event');
      result.push(e);
    }
    return result;
  }
  complete(): boolean { return this.ended && !this.pending.trim(); }
}
