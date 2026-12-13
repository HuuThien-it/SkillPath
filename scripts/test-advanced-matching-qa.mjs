import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

const origin='http://127.0.0.1:18099/api';
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const tag=Date.now().toString(36);
async function api(status,path,token,method='GET',body) {
  const headers=token?{Authorization:'Bearer '+token}:{};
  if(body!==undefined) headers['Content-Type']='application/json';
  const r=await fetch(origin+path,{method,headers,body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  const value=await r.text();
  assert.equal(r.status,status,path+': '+value.slice(0,250));
  return value&&r.headers.get('content-type')?.includes('json')?JSON.parse(value):null;
}
const login=async username=>(await api(200,'/auth/login',null,'POST',{username,password})).token;
const admin=await login('qa_admin');
async function actor(role,key,label) {
  const username='v33_'+key+'_'+tag;
  const account=await api(201,'/users',admin,'POST',{username,password,role,fullName:label+' '+tag});
  return {...account,token:await login(username)};
}
const hr=await actor('HR','hr','QA nhân sự');
const manager=await actor('MANAGER','mgr','QA quản lý');
const next=await actor('MANAGER','mgrb','QA quản lý khác');
const a=await actor('EMPLOYEE','tan','Đặng Tân');
const b=await actor('EMPLOYEE','quyen','Nguyễn Quyên');
const c=await actor('EMPLOYEE','outside','Ngoài phạm vi');
const manage=(e,m)=>api(200,'/manager-assignments/'+e.id,admin,'PUT',{managerId:m.id});
await manage(a,manager); await manage(b,manager); await manage(c,next);
const submit=(e,skillId)=>api(201,'/my/skill-requests',e.token,'POST',{skillId,selfLevel:5});
async function confirm(e,skill,level) {
  const r=await submit(e,skill);
  await api(200,'/approvals/'+r.id+'/manager-review',manager.token,'POST',{approve:true,evaluatedLevel:level});
  await api(200,'/approvals/'+r.id+'/hr-review',hr.token,'POST',{confirm:true,comment:'QA'});
}
await confirm(a,1,4); await confirm(a,2,2); await confirm(b,1,3); await confirm(b,2,3);
await submit(a,2);
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const date=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);
const dates={startsOn:date(-2),endsOn:date(14)};
const p=await api(201,'/staffing/projects',hr.token,'POST',{code:'V33-'+tag,name:'QA V33 '+tag,published:true,...dates});
const project='/staffing/projects/'+p.id;
const spec={name:'Kỹ sư tích hợp',seats:3,recruiting:true,...dates};
const reqs=[{skillId:1,minimumLevel:4,weight:3,type:'MANDATORY'},{skillId:2,minimumLevel:3,weight:1,type:'PREFERRED'}];
await api(400,project+'/roles',hr.token,'POST',{...spec,requirements:[{...reqs[0],weight:0}]});
await api(400,project+'/roles',hr.token,'POST',{...spec,requirements:[{...reqs[0],weight:1.5}]});
const role=(await api(201,project+'/roles',hr.token,'POST',{...spec,requirements:reqs})).role;
const empty=(await api(201,project+'/roles',hr.token,'POST',{...spec,name:'Công việc cũ',requirements:[]})).role;
await api(200,project+'/status',hr.token,'PUT',{status:'OPEN',version:p.version});
const path='/staffing/roles/'+role.id;
const old=await api(200,path+'/candidates',manager.token);
assert.equal(old.items.find(x=>x.employee.employeeId===a.id).match.score,50);
const matching=path+'/matching';
const compare=matching+'/compare';
const r=await api(200,matching,manager.token);
assert.equal(r.total,2);
assert.equal(r.items[0].employee.employeeId,a.id);
assert.equal(r.items[0].advanced.weightedCoverage,75);
assert.equal(r.items[0].advanced.weightedAttainment,91.67);
assert.equal(r.items[0].advanced.skills[1].officialLevel,2);
assert.equal(r.items[1].advanced.mandatoryGaps[0].officialLevel,3);
assert.equal(r.items[0].advanced.eligibility,'NOT_EVALUATED');
assert.equal((await api(200,matching+'?name=dang%20tan',manager.token)).items[0].employee.employeeId,a.id);
assert.equal((await api(200,'/staffing/roles/'+empty.id+'/matching',manager.token)).items[0].advanced.weightedCoverage,null);
await api(403,matching,admin); await api(403,matching,a.token);
await api(404,compare,manager.token,'POST',{employeeIds:[a.id,c.id]});
await api(400,compare,hr.token,'POST',{employeeIds:[a.id,a.id]});
await api(400,matching+'?allocation=50',hr.token);
const occupied=await api(201,'/staffing/roles/'+empty.id+'/assignments/'+a.id,hr.token,'POST',
  {startsOn:date(1),endsOn:date(3),allocation:75});
const window={from:date(3),to:date(5),allocation:30};
const q=new URLSearchParams(window);
const available=await api(200,matching+'?'+q+'&availability=AVAILABLE&size=1',manager.token);
assert.equal(available.total,1);
assert.equal(available.items[0].employee.employeeId,b.id);
const comparison=await api(200,compare,manager.token,'POST',{employeeIds:[a.id,b.id],window});
assert.equal(comparison[1].advanced.availability.remainingCapacity,25);
assert.equal(comparison[1].advanced.eligibility,'INSUFFICIENT_CAPACITY');
await api(201,'/courses',hr.token,'POST',{
  skillId:2,targetLevel:3,title:'0 Active Spring '+tag,resourceUrl:'https://example.com/qa',active:true
});
await api(201,'/courses',hr.token,'POST',{
  skillId:2,targetLevel:3,title:'0 Inactive Spring '+tag,resourceUrl:'https://example.com/qa-inactive',active:false
});
const skills=[{skillId:2,level:3}];
const position=(await api(201,'/positions',hr.token,'POST',{name:'Khung QA '+tag,active:true,skills})).position;
const roadmap=await api(200,'/roadmaps',a.token,'POST',{positionId:position.id});
const makeTemplateRole=name=>api(201,project+'/roles',hr.token,'POST',{
  ...spec,name,templatePositionId:position.id,requirements:[]
});
const firstTemplate=await makeTemplateRole('QA template nguồn');
assert.equal(firstTemplate.requirements[0].weight,1);
assert.equal(firstTemplate.requirements[0].type,'PREFERRED');
const previous=await api(201,'/staffing/roles/'+firstTemplate.role.id+'/assignments/'+a.id,hr.token,'POST',{
  startsOn:date(-1),endsOn:today,allocation:20,reason:'QA kinh nghiệm'
});
await api(200,'/staffing/assignments/'+previous.id+'/status',hr.token,'PUT',{
  status:'COMPLETED',version:previous.version,actualStart:date(-1),actualEnd:today
});
const nextTemplate=await makeTemplateRole('QA template đích');
const relevant=await api(200,'/staffing/roles/'+nextTemplate.role.id+'/my-advanced-match',a.token);
assert.equal(relevant.advanced.relatedStaffingAssignments,1);
assert.ok(relevant.experience.some(entry=>entry.related&&entry.source==='STAFFING'));
const self=await api(200,path+'/my-advanced-match?'+q,a.token);
assert.ok(self.roadmaps.some(step=>step.roadmapId===roadmap.target.id&&step.skillId===2));
assert.equal(self.match.score,50);
assert.ok(self.courses.some(x=>x.title==='0 Active Spring '+tag));
assert.ok(!self.courses.some(x=>x.title==='0 Inactive Spring '+tag));
await api(204,path+'/proposals/'+b.id,manager.token,'PUT');
const proposal=(await api(200,'/staffing/proposals?search='+tag,hr.token)).items.find(x=>x.proposal.employeeId===b.id).proposal;
assert.equal((await api(200,matching+'?proposed=true',manager.token)).items[0].proposalStatus,'PENDING');
const changed=[{...reqs[0],weight:4},reqs[1]];
const rolePath=project+'/roles/'+role.id;
const saved=await api(200,rolePath,hr.token,'PUT',{...spec,version:role.version,requirements:changed});
const assign=(status,policyVersion,reason)=>api(status,'/staffing/proposals/'+proposal.id+'/assignment',hr.token,'POST',{
  proposalVersion:proposal.version,assignment:{startsOn:window.from,endsOn:window.to,allocation:30,policyVersion,reason}
});
await assign(409,role.version,'QA version cũ'); await assign(409,saved.role.version,'');
const assignment=await assign(201,saved.role.version,'QA ngoại lệ kỹ năng bắt buộc');
const history=async()=>(await api(200,project+'/history',hr.token)).items.find(row=>row.assignmentId===assignment.id);
const basis=await history();
const snapshot=JSON.parse(basis.matching);
assert.equal(snapshot.advanced.policyVersion,saved.role.version);
assert.equal(snapshot.advanced.weightedCoverage,20);
assert.equal(snapshot.advanced.mandatoryGaps.length,1);
assert.equal(snapshot.advanced.availability.requestedAllocation,30);
assert.match(basis.reason,/ngoại lệ/);
await api(409,rolePath,hr.token,'PUT',{...spec,version:saved.role.version,requirements:reqs});
await api(200,rolePath,hr.token,'PUT',{...spec,version:saved.role.version,requirements:reqs,acknowledgeImpact:true});
await confirm(b,1,4);
assert.equal((await history()).matching,basis.matching);
assert.equal((await api(200,matching+'?name='+b.username,hr.token)).items[0].advanced.weightedCoverage,100);
for(let i=0;;i++){
  const inbox=await api(200,'/notifications?kind=STAFF_ASSIGN_CREATED',b.token);
  if(inbox.items.some(x=>x.resourceId===assignment.id)) break;
  assert.ok(i<125,'Missing QA RabbitMQ assignment notification'); await delay(350);
}
await manage(c,manager);
await api(200,compare,manager.token,'POST',{employeeIds:[a.id,c.id]});
await manage(c,next);
await api(404,compare,manager.token,'POST',{employeeIds:[a.id,c.id]});
await api(200,'/users/'+c.id+'/status',admin,'PUT',{active:false});
await api(409,path+'/assignments/'+c.id,hr.token,'POST',{startsOn:window.from,endsOn:window.to,allocation:10,reason:'QA'});
const accountStatus='/users/'+a.id+'/status';
await api(200,accountStatus,admin,'PUT',{active:false});
const locked='/staffing/assignments/'+occupied.id;
const reduction={startsOn:occupied.startsOn,endsOn:occupied.endsOn,allocation:70,version:occupied.version};
const reduced=await api(200,locked,hr.token,'PUT',reduction);
await api(409,locked,hr.token,'PUT',{...reduction,allocation:75,version:reduced.version});
await api(200,accountStatus,admin,'PUT',{active:true});
await api(200,locked,hr.token,'PUT',{...reduction,allocation:75,version:reduced.version});
await mkdir('backend/target/v33-qa',{recursive:true});
await writeFile('backend/target/v33-qa/fixture.json',JSON.stringify({
  ADMIN:'qa_admin',HR:hr.username,MANAGER:manager.username,EMPLOYEE:a.username,other:b.username,project:p.id,
  role:role.id,a:a.id,b:b.id,names:[a.fullName,b.fullName],window,assignment:assignment.id
},null,2));
console.log('PASS weighted matching, scope, availability, comparison, development, proposal, exception, history and notification');
