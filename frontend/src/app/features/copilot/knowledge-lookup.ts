export const KNOWLEDGE_QUESTION_LIMIT = 600;
export interface KnowledgeReference {
  id: string; title: string; excerpt: string; source: string;
  section: string; sourceCommit: string; corpusVersion: string;
}
export interface KnowledgeLookup {
  status: 'REFERENCES' | 'NO_MATCH'; notice: string; references: KnowledgeReference[];
}
export function validKnowledgeQuestion(value: string): boolean {
  return !!value.trim() && value.length <= KNOWLEDGE_QUESTION_LIMIT && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/u.test(value);
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid lookup response');
  return value as Record<string, unknown>;
}
function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid lookup field');
  return value;
}
export function parseKnowledgeLookup(value: unknown): KnowledgeLookup {
  const data = object(value);
  const status = data['status'];
  const items = data['references'];
  if ((status !== 'REFERENCES' && status !== 'NO_MATCH') || !Array.isArray(items) || items.length > 3 ||
      (status === 'REFERENCES' ? items.length === 0 : items.length !== 0)) throw new Error('Invalid lookup status');
  const references = items.map(item => {
    const ref = object(item);
    const id = text(ref['id'], 80), source = text(ref['source'], 120), sourceCommit = text(ref['sourceCommit'], 40);
    if (!/^[a-z0-9-]+$/.test(id) || !['docs/SRS_TRACEABILITY.md','docs/AI_COPILOT.md'].includes(source) ||
        !/^[a-f0-9]{40}$/.test(sourceCommit)) throw new Error('Invalid reference metadata');
    return {id, source, sourceCommit, title: text(ref['title'], 200), excerpt: text(ref['excerpt'], 4000),
      section: text(ref['section'], 500), corpusVersion: text(ref['corpusVersion'], 80)};
  });
  if (new Set(references.map(r => r.id)).size !== references.length) throw new Error('Duplicate references');
  return {status, notice: text(data['notice'], 600), references};
}
