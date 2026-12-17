export interface CareerPosition { id: number; name: string; }
export interface Skill { skillId: number; name: string; confirmedLevel: number; requiredLevel: number; gap: number; status: string; }
export interface Course { courseId: number; title: string; targetLevel: number; resourceUrl: string | null; nextLevel: boolean; }
export interface SkillPlan { skillId: number; skillName: string; priority: number; confirmedLevel: number; requiredLevel: number; gapLevels: number; milestones: number[]; courses: Course[]; }
export interface Coach { positionId: number; positionName: string; skills: Skill[]; plans: SkillPlan[]; achieved: number; total: number; unconfirmed: number; needsImprovement: number; coverage: number; completion: number; remaining: number; allMet: boolean; totalCourses: number; summary: string; nextStep: string; catalogNotice: string; notice: string; }
function fail(): never { throw new Error('Invalid career response'); }
function obj(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(); return v as Record<string, unknown>; }
function arr(v: unknown, max: number): unknown[] { if (!Array.isArray(v) || v.length > max) return fail(); return v; }
function num(v: unknown, min=0, max=Number.MAX_SAFE_INTEGER): number { if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < min || v > max) return fail(); return v; }
function str(v: unknown,max=2000): string { if (typeof v !== 'string' || !v.trim() || v.length>max) return fail(); return v; }
function same(a: unknown,b: unknown): void { if(a!==b) fail(); }
export function courseUrl(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 500 || !/^https:\/\//i.test(v) || /[\x00-\x20\x7f\\]/.test(v)) return null;
  try { const u = new URL(v); return u.protocol === 'https:' && u.hostname && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function parsePositions(value: unknown): CareerPosition[] {
  const seen = new Set<number>();
  return arr(value,10000).map(item=>{ const p=obj(item); const id=num(p['id'],1); same(p['active'],true); if(seen.has(id)) fail(); seen.add(id); return {id,name:str(p['name'],120)}; });
}
export function parseCoach(value: unknown, expectedId: number): Coach {
  const root=obj(value); same(root['methodVersion'],'career-coach-local-v1');
  const positionId=num(root['positionId'],1); same(positionId,expectedId); const positionName=str(root['positionName'],120);
  const seen=new Set<number>();
  const skills=arr(root['skills'],200).map(item=>{ const s=obj(item); const skillId=num(s['skillId'],1); if(seen.has(skillId)) fail(); seen.add(skillId);
    const name=str(s['name'],200), confirmedLevel=num(s['confirmedLevel'],0,5), requiredLevel=num(s['requiredLevel'],1,5), gap=Math.max(0,requiredLevel-confirmedLevel);
    const status=gap===0?'ACHIEVED':confirmedLevel===0?'MISSING':'NEED_IMPROVEMENT'; same(s['gap'],gap); same(s['status'],status);
    return {skillId,name,confirmedLevel,requiredLevel,gap,status}; });
  if(!skills.length) fail();
  const total=skills.length, achieved=skills.filter(s=>s.gap===0).length, unconfirmed=skills.filter(s=>s.status==='MISSING').length, needsImprovement=total-achieved-unconfirmed;
  const remaining=skills.reduce((sum,s)=>sum+s.gap,0), required=skills.reduce((sum,s)=>sum+s.requiredLevel,0), credited=required-remaining;
  const coverage=Math.round(100*achieved/total), completion=Math.floor(100*credited/required), allMet=achieved===total;
  const plan=obj(root['learningPlan']), readiness=obj(plan['readiness']), insights=obj(readiness['insights']);
  same(plan['methodVersion'],'learning-plan-v1'); same(readiness['methodVersion'],'level-completion-v1');
  for(const [k,v] of Object.entries({positionId,positionName,totalRequired:total,achieved,unconfirmed,needsImprovement,coveragePercent:coverage,totalGapLevels:remaining})) same(insights[k],v);
  for(const [k,v] of Object.entries({requiredLevelUnits:required,creditedLevelUnits:credited,remainingLevelUnits:remaining,levelCompletionPercent:completion,status:allMet?'ALL_REQUIREMENTS_MET':unconfirmed===total?'NO_CONFIRMED_SKILLS':'DEVELOPMENT_NEEDED'})) same(readiness[k],v);
  same(plan['totalMilestones'],remaining);
  const priorities=skills.filter(s=>s.gap>0).sort((a,b)=>b.gap-a.gap||b.requiredLevel-a.requiredLevel||a.skillId-b.skillId);
  const rawPlans=arr(plan['skillPlans'],200), rawPriorities=arr(insights['priorities'],200), catalog=obj(root['courses']), rawCourses=arr(catalog['skills'],200);
  same(rawPlans.length,priorities.length); same(rawPriorities.length,priorities.length); same(rawCourses.length,priorities.length);
  same(catalog['methodVersion'],'catalog-match-v1'); same(catalog['positionId'],positionId); same(catalog['positionName'],positionName);
  const plans=priorities.map((s,i)=>{
    const p=obj(rawPlans[i]), c=obj(rawCourses[i]), priority=obj(rawPriorities[i]);
    for(const [k,v] of Object.entries(s)) same(priority[k],v);
    for(const x of [p,c]) for(const [k,v] of Object.entries({skillId:s.skillId,skillName:s.name,priority:i+1,confirmedLevel:s.confirmedLevel,requiredLevel:s.requiredLevel})) same(x[k],v);
    same(p['gapLevels'],s.gap); same(p['focus'],s.confirmedLevel===0?'BASELINE_REVIEW':'LEVEL_UP');
    const milestones=arr(p['milestones'],5).map((m,j)=>{const a=obj(m); const target=s.confirmedLevel+j+1; same(a['targetLevel'],target); same(JSON.stringify(a['actions']),JSON.stringify(['REVIEW_REQUIREMENTS','PRACTICE','PREPARE_EVIDENCE','REQUEST_REVIEW'])); return target;}); same(milestones.length,s.gap);
    const courseIds=new Set<number>(); const courses=arr(c['courses'],3).map(item=>{const a=obj(item); const courseId=num(a['courseId'],1), targetLevel=num(a['targetLevel'],s.confirmedLevel+1,s.requiredLevel); if(courseIds.has(courseId)) fail(); courseIds.add(courseId); const nextLevel=targetLevel===s.confirmedLevel+1; same(a['nextLevel'],nextLevel); return {courseId,targetLevel,title:str(a['title'],150),resourceUrl:courseUrl(a['resourceUrl']),nextLevel};});
    return {skillId:s.skillId,skillName:s.name,priority:i+1,confirmedLevel:s.confirmedLevel,requiredLevel:s.requiredLevel,gapLevels:s.gap,milestones,courses};
  });
  const totalCourses=plans.reduce((sum,p)=>sum+p.courses.length,0); same(catalog['totalCourses'],totalCourses); same(catalog['skillsWithoutCourses'],plans.filter(p=>!p.courses.length).length);
  const g=obj(root['guidance']); const first=plans[0]; same(g['nextAction'],!first?'MAINTAIN':first.confirmedLevel===0?'REVIEW_BASELINE':'PRACTICE_NEXT_LEVEL'); same(g['prioritySkillId'],first?.skillId??null); same(g['nextLevel'],first?first.confirmedLevel+1:null);
  return {positionId,positionName,skills,plans,achieved,total,unconfirmed,needsImprovement,coverage,completion,remaining,allMet,totalCourses,summary:str(g['summary']),nextStep:str(g['nextStep']),catalogNotice:str(g['catalogNotice']),notice:str(root['notice'])};
}
