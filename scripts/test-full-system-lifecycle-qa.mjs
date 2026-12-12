import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {mkdir,writeFile} from 'node:fs/promises';
import {login,request,expect} from './full-system-qa-http.mjs';

const tag=Date.now().toString(36);
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const admin=await login('qa_admin',password);
async function actor(role, marker, fullName) {
  const username='audit_'+marker+'_'+tag;
  const account=await expect(201,'/users',admin,'POST',{username,password,fullName,role});
  return {...account, username, token:await login(username,password)};
}
const employee=await actor('EMPLOYEE','tanvlog','Nguyễn Duy Tân '+tag);
const manager=await actor('MANAGER','manager','Quản lý hiện hành '+tag);
const replacement=await actor('MANAGER','next','Quản lý tiếp nhận '+tag);
const hr=await actor('HR','hr','Nhân sự '+tag);
assert.equal((await expect(200,'/my/skill-review-readiness',employee.token)).managerAssigned,false);
const submitted=await expect(201,'/my/skill-requests',employee.token,'POST',{skillId:1,selfLevel:4});
assert.equal(submitted.status,'PENDING_MANAGER');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=','base64');
const file=new FormData();
file.set('file',new Blob([png],{type:'image/png'}),'java.png');
file.set('skillId','1');
file.set('requestId',String(submitted.id));
file.set('title','Java QA');
await expect(201,'/evidence',employee.token,'POST',file);
assert.equal((await expect(200,'/my/skills',employee.token)).length,0);
const work=await expect(200,'/work-center?area=ONBOARDING&q='+employee.username,admin);
assert.equal(work.total,1);
assert.equal(work.items[0].path,'/admin/manager-assignments?employeeId='+employee.id);

const dept=await expect(201,'/departments',admin,'POST',{code:'AUD_'+tag,name:'QA Audit '+tag});
const otherDept=await expect(201,'/departments',admin,'POST',{code:'AUDB_'+tag,name:'QA Audit B '+tag});
const move=(user,department)=>expect(200,'/departments/members/'+user.id,admin,'PUT',{departmentId:department.id});
for (const user of [manager,replacement,employee]) await move(user,dept);
const assign=(choice)=>expect(200,'/manager-assignments/'+employee.id,admin,'PUT',{managerId:choice.id});
await assign(manager);
await assign(manager);
assert.equal((await expect(200,'/my/skill-review-readiness',employee.token)).managerAssigned,true);
assert.equal((await expect(200,'/work-center?area=ONBOARDING&q='+employee.username,admin)).total,0);
async function waitNotice(user, kind, id) {
  for (let round=0; round<50; round++) {
    const page=await expect(200,'/notifications?kind='+kind,user.token);
    const found=page.items.filter(item=>item.resourceId===id);
    if (found.length) return found;
    await wait(300);
  }
  assert.fail('Notification not delivered: '+kind);
}
assert.equal((await waitNotice(manager,'SUBMITTED',submitted.id)).length,1);
await assign(replacement);
assert.equal((await waitNotice(replacement,'SUBMITTED',submitted.id)).length,1);
assert.equal((await expect(200,'/notifications?kind=SUBMITTED',manager.token)).items.some(item=>item.resourceId===submitted.id),false);
await expect(404,'/approvals/'+submitted.id+'/manager-review',manager.token,'POST',{approve:true,evaluatedLevel:3});
await expect(200,'/approvals/'+submitted.id+'/manager-review',replacement.token,'POST',{approve:true,evaluatedLevel:3});
assert.equal((await expect(200,'/my/skills',employee.token)).length,0);
await expect(200,'/approvals/'+submitted.id+'/hr-review',hr.token,'POST',{confirm:true,comment:'Xác nhận QA'});
const official=await expect(200,'/my/skills',employee.token);
assert.equal(official.find(row=>row.skillId===1).level,3);

const positionResult=await expect(201,'/positions',hr.token,'POST',{
  name:'Khung Java '+tag,active:true,skills:[{skillId:1,level:4},{skillId:2,level:3},{skillId:3,level:2}]
});
const position=positionResult.position;
await expect(200,'/employee-positions/'+employee.id,hr.token,'PUT',{positionId:position.id});
assert.equal((await expect(200,'/employee-positions/me',employee.token)).positionId,position.id);

const list=await expect(200,'/hr/employees?q='+employee.username,hr.token);
assert.deepEqual(list.items.map(row=>row.id),[employee.id]);
assert.deepEqual((await expect(200,'/manager/employees?q='+employee.username,replacement.token)).items.map(row=>row.id),[employee.id]);
assert.equal((await expect(200,'/manager/employees?q='+employee.username,manager.token)).total,0);
assert.ok((await expect(200,'/skill-matrix?employee='+employee.username,replacement.token)).rows.some(row=>row.id===employee.id));

const begin=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const end=new Date(Date.parse(begin+'T00:00:00Z')+31*86400000).toISOString().slice(0,10);
const dates={startsOn:begin,endsOn:end};
const project=await expect(201,'/staffing/projects',hr.token,'POST',{
  code:'AUD-'+tag,name:'Dự án audit '+tag,published:true,...dates
});
const projectPath='/staffing/projects/'+project.id;
const role=(await expect(201,projectPath+'/roles',hr.token,'POST',{
  name:'Kỹ sư audit',...dates,recruiting:true,seats:2,requirements:[{skillId:1,minimumLevel:4}]
})).role;
await expect(200,projectPath+'/status',hr.token,'PUT',{status:'OPEN',version:project.version});
const candidate='/staffing/roles/'+role.id+'/candidates?name='+employee.username;
assert.equal((await expect(200,candidate,replacement.token)).total,1);
assert.equal((await expect(200,candidate,manager.token)).total,0);
await expect(204,'/staffing/roles/'+role.id+'/proposals/'+employee.id,replacement.token,'PUT');
const proposals='/staffing/proposals?search='+employee.username;
const proposal=(await expect(200,proposals,hr.token)).items[0].proposal;
assert.equal(proposal.status,'PENDING');
await move(employee,otherDept);
await move(employee,dept);
const after=(await expect(200,proposals,hr.token)).items[0].proposal;
assert.equal(after.status,'CLOSED');
assert.equal(after.version,proposal.version+1);
const events=await expect(200,'/staffing/proposals/'+proposal.id+'/history',hr.token);
assert.equal(events.filter(event=>event.status==='CLOSED').length,1);
assert.equal(events[0].actorId,null);
assert.equal(events[0].reason,'MANAGER_SCOPE_REVOKED');

const cycle=await expect(201,'/assessment-cycles',hr.token,'POST',{name:'Audit '+tag,...dates,departmentIds:[dept.id]});
const members=await expect(200,'/assessment-cycles/'+cycle.id+'/members',replacement.token);
assert.ok(members.some(item=>item.employeeId===employee.id&&!item.completed));
const review='/assessment-cycles/'+cycle.id+'/members/'+employee.id+'/reviews';
await expect(204,review,replacement.token,'POST',{skillId:1,level:4});
assert.equal((await request(review,replacement.token,'POST',{skillId:1,level:4})).status,409);
assert.equal((await expect(200,'/assessment-cycles/mine?cycleId='+cycle.id,employee.token))[0].completed,true);
assert.equal((await expect(200,'/my/skills',employee.token)).find(row=>row.skillId===1).level,3);
await mkdir('backend/target/full-system-audit',{recursive:true});
await writeFile('backend/target/full-system-audit/fixture.json',JSON.stringify({
  accounts:{ADMIN:'qa_admin',HR:hr.username,MANAGER:replacement.username,EMPLOYEE:employee.username},
  employee:employee.id, project:project.id, tag
},null,2));
console.log('PASS handover, approval and attachment, shared search, closure history, scope, assessment and position');
