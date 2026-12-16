export interface VisualSkill {
  skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number;
}
export interface VisualTarget {
  position: { id: number; name: string; active: boolean };
  skills: VisualSkill[];
}
export const PAGE_SIZE = 8;
export function level(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(5, value)) : 0;
}
export function uniqueTargets(current: VisualTarget | null, others: (VisualTarget | null)[]): VisualTarget[] {
  const result = new Map<number, VisualTarget>();
  for (const item of [current, ...others]) if (item && !result.has(item.position.id)) result.set(item.position.id, item);
  return [...result.values()];
}
export function point(index: number, count: number, radius: number, cx = 180, cy = 166) {
  const angle = -Math.PI / 2 + index * 2 * Math.PI / Math.max(1, count);
  return {x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle)};
}
export function polygon(skills: readonly VisualSkill[], value: (s: VisualSkill) => number, radius = 112): string {
  return skills.map((s,i) => { const p=point(i,skills.length,radius*level(value(s))/5); return `${p.x.toFixed(2)},${p.y.toFixed(2)}`; }).join(' ');
}
export function orderedSkills(skills: readonly VisualSkill[]): VisualSkill[] {
  return [...skills].sort((a,b) => (level(b.requiredLevel)-level(b.confirmedLevel))-(level(a.requiredLevel)-level(a.confirmedLevel)) || a.name.localeCompare(b.name,'vi') || a.skillId-b.skillId);
}
export function shortLabel(value: string, limit = 15): string {
  const chars = Array.from(value); return chars.length > limit ? chars.slice(0,limit-1).join('')+'…' : value;
}
export function missing(s: VisualSkill): number { return Math.max(0,level(s.requiredLevel)-level(s.confirmedLevel)); }
