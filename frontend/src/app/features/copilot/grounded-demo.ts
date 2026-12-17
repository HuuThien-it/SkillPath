export const DEMO_QUESTIONS = [
  {id: 'demo-gap-01', label: 'Ví dụ Skill Gap', question: 'Skill Gap được tính như thế nào?'},
  {id: 'demo-roadmap-01', label: 'Ví dụ Roadmap', question: 'Roadmap được tạo từ đâu?'}
] as const;
export type DemoId = typeof DEMO_QUESTIONS[number]['id'];
export interface DemoSource { id: DemoId; title: string; excerpt: string; version: 'synthetic-demo-v1'; }
export interface DemoResult { status: 'DEMO_ANSWER' | 'NO_ANSWER'; notice: string; answer: string; sources: DemoSource[]; }
export function demoRequest(id: DemoId, confirmed: boolean): {question: string; confirmed: true} {
  const demo = DEMO_QUESTIONS.find(q => q.id === id);
  if (!demo || confirmed !== true) throw new Error('Invalid demo selection');
  return {question: demo.question, confirmed: true};
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid response');
  return value as Record<string, unknown>;
}
function text(value: unknown, limit: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(value)) throw new Error('Invalid text');
  return value;
}
export function parseDemoResult(value: unknown, expected: DemoId): DemoResult {
  if (!DEMO_QUESTIONS.some(q => q.id === expected)) throw new Error('Unknown example');
  const data = object(value), status = data['status'], items = data['sources'];
  const notice = text(data['notice'], 600);
  if (!Array.isArray(items)) throw new Error('Invalid sources');
  if (status === 'NO_ANSWER' && data['answer'] === '' && items.length === 0) return {status, notice, answer: '', sources: []};
  if (status !== 'DEMO_ANSWER' || items.length !== 1) throw new Error('Invalid status');
  const answer = text(data['answer'], 2000), src = object(items[0]);
  if (/[\[\]<>]|https?:|www\./iu.test(answer) || /\p{Cf}/u.test(answer)) throw new Error('Invalid answer');
  if (src['id'] !== expected || src['version'] !== 'synthetic-demo-v1') throw new Error('Invalid provenance');
  return {status, notice, answer, sources: [{id: expected, title: text(src['title'], 200), excerpt: text(src['excerpt'], 1400), version: 'synthetic-demo-v1'}]};
}
