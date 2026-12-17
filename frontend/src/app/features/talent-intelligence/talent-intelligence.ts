export type View = 'team' | 'training';
export type DataStatus = 'NO_EMPLOYEES' | 'NO_FRAMEWORK' | 'PARTIAL_FRAMEWORK' | 'ALL_FRAMEWORKS';
export interface DepartmentOption { id:number; name:string }
export interface Metrics { employees:number; employeesWithFramework:number; employeesWithoutFramework:number; requirements:number; met:number; unmet:number; coveragePercent:number|null; frameworkPercent:number|null; dataStatus:DataStatus }
export interface Course { courseId:number; title:string; targetLevel:number }
export interface Need { priority:number; skillId:number; skill:string; requiredLevel:number; demand:number; missing:number; holders:number; holderCountDeficit:number; signal:'HOLDER_COUNT_DEFICIT'|'GAP_WITHOUT_HOLDER_COUNT_DEFICIT'; action:'REVIEW_CATALOG_COURSES'|'REVIEW_CATALOG_GAP'; courses:Course[] }
interface Base { asOf:string; departmentId:number; departmentOptions:DepartmentOption[] }
export interface TeamSnapshot extends Base { kind:'team'; summary:Metrics; departments:{id:number;name:string;metrics:Metrics}[] }
export interface TrainingSnapshot extends Base { kind:'training'; dataStatus:DataStatus; totalUnmet:number; listedUnmet:number; unlistedUnmet:number; sourceLimit:number; groupsWithCourses:number; groupsWithoutCourses:number; priorities:Need[] }
export type Snapshot=TeamSnapshot|TrainingSnapshot;
const fail=():never=>{throw new Error('Invalid talent intelligence response');};
function obj(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))return fail();return x as Record<string,unknown>}
function num(x:unknown,min=0,max=Number.MAX_SAFE_INTEGER):number{if(typeof x!=='number'||!Number.isSafeInteger(x)||x<min||x>max)return fail();return x}
function str(x:unknown,max=200):string{if(typeof x!=='string'||!x.trim()||x.length>max||/[\u0000-\u001f\u007f]/.test(x))return fail();return x}
function arr(x:unknown,max:number):unknown[]{if(!Array.isArray(x)||x.length>max)return fail();return x}
function unique<T>(xs:T[]):T[]{if(new Set(xs).size!==xs.length)return fail();return xs}
function status(x:unknown):DataStatus{if(x==='NO_EMPLOYEES'||x==='NO_FRAMEWORK'||x==='PARTIAL_FRAMEWORK'||x==='ALL_FRAMEWORKS')return x;return fail()}
function percent(n:number,d:number):number|null{return d===0?null:Number(BigInt(n)*100n/BigInt(d))}
function metrics(x:unknown):Metrics{
 const a=obj(x),employees=num(a['employees']),employeesWithFramework=num(a['employeesWithFramework']),employeesWithoutFramework=num(a['employeesWithoutFramework']),requirements=num(a['requirements']),met=num(a['met']),unmet=num(a['unmet']);
 if(employeesWithFramework>employees||employeesWithoutFramework!==employees-employeesWithFramework||requirements<employeesWithFramework||met>requirements||unmet!==requirements-met||(!employeesWithFramework&&requirements))return fail();
 const dataStatus:DataStatus=!employees?'NO_EMPLOYEES':!employeesWithFramework?'NO_FRAMEWORK':employeesWithFramework<employees?'PARTIAL_FRAMEWORK':'ALL_FRAMEWORKS';
 const coveragePercent=percent(met,requirements),frameworkPercent=percent(employeesWithFramework,employees);
 if(a['dataStatus']!==dataStatus||a['coveragePercent']!==coveragePercent||a['frameworkPercent']!==frameworkPercent)return fail();
 return {employees,employeesWithFramework,employeesWithoutFramework,requirements,met,unmet,coveragePercent,frameworkPercent,dataStatus};
}
function base(raw:Record<string,unknown>,requested:number):Base{
 const departmentId=num(raw['departmentId'],-1),asOf=str(raw['asOf'],10);
 if(departmentId!==requested||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf)return fail();
 const departmentOptions=arr(raw['departmentOptions'],10000).map(x=>{const a=obj(x);return {id:num(a['id']),name:str(a['name'])}});
 unique(departmentOptions.map(d=>d.id));if(departmentId!==-1&&!departmentOptions.some(d=>d.id===departmentId))return fail();
 return {departmentId,asOf,departmentOptions};
}
export function parseTeam(raw:unknown,requested:number):TeamSnapshot{
 const a=obj(raw),b=base(a,requested),v=obj(a['intelligence']);if(v['methodVersion']!=='team-coverage-v1')return fail();
 const summary=metrics(v['summary']);const departments=arr(v['departments'],10000).map(x=>{const d=obj(x),id=num(d['id']),name=str(d['name']),m=metrics(d['metrics']);if(!m.employees||!b.departmentOptions.some(o=>o.id===id&&o.name===name)||(requested!==-1&&id!==requested))return fail();return {id,name,metrics:m}});
 unique(departments.map(d=>d.id));
 for(const field of ['employees','employeesWithFramework','employeesWithoutFramework','requirements','met','unmet'] as const){const sum=departments.reduce((s,d)=>s+BigInt(d.metrics[field]),0n);if(sum!==BigInt(summary[field]))return fail()}
 return {...b,kind:'team',summary,departments};
}
export function parseTraining(raw:unknown,requested:number):TrainingSnapshot{
 const a=obj(raw),b=base(a,requested),v=obj(a['trainingNeeds']);if(v['methodVersion']!=='training-needs-v1')return fail();
 const dataStatus=status(v['dataStatus']),totalUnmet=num(v['totalUnmet']),listedUnmet=num(v['listedUnmet']),unlistedUnmet=num(v['unlistedUnmet']),sourceLimit=num(v['sourceLimit'],20,20),groupsWithCourses=num(v['groupsWithCourses'],0,20),groupsWithoutCourses=num(v['groupsWithoutCourses'],0,20);
 if(listedUnmet>totalUnmet||unlistedUnmet!==totalUnmet-listedUnmet||((dataStatus==='NO_EMPLOYEES'||dataStatus==='NO_FRAMEWORK')&&totalUnmet!==0))return fail();
 const priorities=arr(v['priorities'],sourceLimit).map((x,i):Need=>{
  const r=obj(x),priority=num(r['priority'],1,20),skillId=num(r['skillId'],1),skill=str(r['skill']),requiredLevel=num(r['requiredLevel'],1,5),demand=num(r['demand'],1),missing=num(r['missing'],1),holders=num(r['holders']),holderCountDeficit=num(r['holderCountDeficit']);
  if(priority!==i+1||missing>demand||holders<demand-missing||holderCountDeficit!==Math.max(0,demand-holders)||holderCountDeficit>missing)return fail();
  const signal=holderCountDeficit?'HOLDER_COUNT_DEFICIT':'GAP_WITHOUT_HOLDER_COUNT_DEFICIT';if(r['signal']!==signal)return fail();
  const courses=arr(r['courses'],3).map(x=>{const c=obj(x),courseId=num(c['courseId'],1),title=str(c['title'],150),targetLevel=num(c['targetLevel'],1,5);if(targetLevel!==requiredLevel)return fail();return {courseId,title,targetLevel}});
  unique(courses.map(c=>c.courseId));const action=courses.length?'REVIEW_CATALOG_COURSES':'REVIEW_CATALOG_GAP';if(r['action']!==action)return fail();
  return {priority,skillId,skill,requiredLevel,demand,missing,holders,holderCountDeficit,signal,action,courses};
 });
 unique(priorities.map(r=>`${r.skillId}:${r.requiredLevel}`));
 if(priorities.reduce((s,r)=>s+BigInt(r.missing),0n)!==BigInt(listedUnmet)||groupsWithCourses!==priorities.filter(r=>r.courses.length>0).length||groupsWithoutCourses!==priorities.length-groupsWithCourses)return fail();
 for(let i=1;i<priorities.length;i++){const a=priorities[i-1],b=priorities[i];if(a.holderCountDeficit<b.holderCountDeficit||(a.holderCountDeficit===b.holderCountDeficit&&(a.missing<b.missing||(a.missing===b.missing&&(a.skillId>b.skillId||(a.skillId===b.skillId&&a.requiredLevel<b.requiredLevel))))))return fail()}
 return {...b,kind:'training',dataStatus,totalUnmet,listedUnmet,unlistedUnmet,sourceLimit,groupsWithCourses,groupsWithoutCourses,priorities};
}
