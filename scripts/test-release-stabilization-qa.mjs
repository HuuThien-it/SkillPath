import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {expect,login,request} from './full-system-qa-http.mjs';

assert.equal(process.env.SKILLPATH_FULL_AUDIT_QA_API,'http://127.0.0.1:18095/api','Use the release QA server');
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const tag=Date.now().toString(36);
const admin=await login('qa_admin',password);
const hr=await actor('HR','hr','Nhân sự');
const employee=await actor('EMPLOYEE','tanvlog','Đặng Tân Q%_');
const outside=await actor('EMPLOYEE','outside','Đặng Tân Q%_');
const manager=await actor('MANAGER','mgr','Quản lý');
const replacement=await actor('MANAGER','replace','Quản lý kế tiếp');

async function actor(role, handle, name) {
  const username='rel_'+handle+'_'+tag;
  const account=await expect(201,'/users',admin,'POST',{username,role,password,fullName:name+' '+tag});
  return {...account,username,token:await login(username,password)};
}
const org=(user, suffix)=>'/users/'+user.id+'/'+suffix;
const lock=(user,active)=>expect(200,org(user,'status'),admin,'PUT',{active});
const role=(user,role)=>expect(200,org(user,'role'),admin,'PUT',{role});
const assign=(user,manager)=>expect(200,'/manager-assignments/'+user.id,admin,'PUT',{managerId:manager.id});
const submit=(user,skillId)=>expect(201,'/my/skill-requests',user.token,'POST',{skillId,selfLevel:4});
const queue=(who, kind, term, filters='')=>expect(200,'/approvals/'+kind+'?employee='+encodeURIComponent(term)+filters,who.token);
const listed=(token,term,filters='')=>expect(200,'/users/search?q='+encodeURIComponent(term)+filters,token);
const onboard=()=>expect(200,'/work-center?area=ONBOARDING&q='+employee.username,admin);
const readiness=()=>expect(200,'/my/skill-review-readiness',employee.token);
const work=async (id, wanted) => {
  const data=await expect(200,'/work-center?area=STAFFING&size=50',hr.token);
  assert.equal(data.items.some(it=>it.path==='/staffing/assignments?assignmentId='+id),wanted);
};

const [java,spring]=[await submit(employee,1),await submit(employee,2)];
await submit(outside,1);
assert.equal(java.status,'PENDING_MANAGER');
assert.equal((await readiness()).managerAssigned,false);
assert.equal((await onboard()).total,1);
assert.equal((await queue(hr,'hr',employee.username,'&status=APPROVED_MANAGER')).total,0);
await expect(403,'/users/search?q=Q',employee.token);
await expect(403,'/approvals/hr',manager.token);

await assign(employee,manager);
assert.equal((await readiness()).managerAssigned,true);
for (const term of ['Q','dang tan Q','ĐẶNG TÂN','%_',employee.username,'  '+tag+'  ']) {
  const accounts=await listed(admin,term,'&role=EMPLOYEE&size=1');
  assert.ok(accounts.items.some(it=>it.id===employee.id||it.id===outside.id),term);
  const scoped=await queue(manager,'manager',term,'&status=PENDING_MANAGER&size=1&page=1');
  assert.equal(scoped.total,2,term);
  assert.equal(scoped.items[0].proposal.employeeId,employee.id);
  assert.ok((await queue(hr,'hr',term,'&size=1')).total>=2,term);
}
assert.equal((await listed(admin,'%_','&role=EMPLOYEE')).totalElements,2);
assert.equal((await listed(admin,'_', '&role=EMPLOYEE&size=1&page=1')).items.length,1);
assert.equal((await queue(manager,'manager','x%_')).total,0);
assert.equal((await queue(manager,'manager',outside.username)).total,0);
assert.equal((await queue(hr,'hr',outside.username)).total,1);
await expect(200,'/admin/audit?q='+encodeURIComponent('dang tan'),admin);
const notices=async (who, ids, count) => {
  for (let attempt=0;attempt<40;attempt++) {
    const inbox=await expect(200,'/notifications?kind=SUBMITTED&size=50',who.token);
    const amounts=ids.map(id=>inbox.items.filter(item=>item.resourceId===id).length);
    if (amounts.every(n=>n>=count)) { assert.deepEqual(amounts,ids.map(()=>count)); return; }
    await wait(300);
  }
  assert.fail('Expected notification count '+count);
};
const pending=[java.id,spring.id];
await notices(manager,pending,1);
await lock(manager,false);
await expect(401,'/approvals/manager',manager.token);
assert.equal((await readiness()).managerAssigned,false);
await lock(manager,true);
manager.token=await login(manager.username,password);
await notices(manager,pending,2);
await lock(manager,true);
await role(manager,'HR');
assert.equal((await readiness()).managerAssigned,false);
await role(manager,'MANAGER');
manager.token=await login(manager.username,password);
await notices(manager,pending,3);
await role(manager,'MANAGER');

const dep=await expect(201,'/departments',admin,'POST',{code:'REL_'+tag,name:'QA Release '+tag});
const other=await expect(201,'/departments',admin,'POST',{code:'RELB_'+tag,name:'QA Release B '+tag});
const move=(user,department)=>expect(200,'/departments/members/'+user.id,admin,'PUT',{departmentId:department.id});
await move(manager,dep);
assert.equal((await readiness()).managerAssigned,false);
await move(employee,dep);
await notices(manager,pending,4);
assert.equal((await onboard()).total,0);
await expect(200,'/approvals/'+java.id+'/manager-review',manager.token,'POST',{approve:true,evaluatedLevel:3});
await move(employee,other);
assert.equal((await readiness()).managerAssigned,false);
await move(employee,dep);
await notices(manager,[java.id],4);
await notices(manager,[spring.id],5);
await move(manager,other);
await move(manager,dep);
await notices(manager,[spring.id],6);
await move(replacement,dep);
await assign(employee,replacement);
await assign(employee,replacement);
await notices(replacement,[spring.id],1);
assert.equal((await queue(manager,'manager',employee.username)).total,0);
const hrHistory=await queue(hr,'hr',employee.username,'&status=APPROVED_MANAGER');
assert.equal(hrHistory.items[0].proposal.id,java.id);
assert.equal(hrHistory.items[0].history[0].decision,'APPROVED');

const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const dates={startsOn:date,endsOn:date};
const project=await expect(201,'/staffing/projects',hr.token,'POST',{
  code:'REL-'+tag,name:'QA release '+tag,departmentId:dep.id,published:true,...dates
});
const staffingRole=(name)=>expect(201,'/staffing/projects/'+project.id+'/roles',hr.token,'POST',{
  name,seats:1,recruiting:true,requirements:[],...dates
});
const first=(await staffingRole('Điều phối')).role;
const second=(await staffingRole('Kiểm thử')).role;
await expect(200,'/staffing/projects/'+project.id+'/status',hr.token,'PUT',{status:'OPEN',version:project.version});
const place=(status,role,user)=>expect(status,'/staffing/roles/'+role.id+'/assignments/'+user.id,hr.token,'POST',{...dates,allocation:100});
const original=await place(201,first,employee);
await expect(204,'/staffing/roles/'+second.id+'/proposals/'+employee.id,replacement.token,'PUT');
const proposalPage='/staffing/proposals?search='+employee.username;
const proposal=(await expect(200,proposalPage,hr.token)).items[0].proposal;
await lock(employee,false);
await expect(401,'/my/skills',employee.token);
const active=(await expect(200,'/staffing/assignments?assignmentId='+original.id,hr.token)).items[0];
assert.equal(active.status,'ACTIVE');
await work(original.id,true);
assert.equal((await expect(200,proposalPage,hr.token)).items[0].proposal.status,'CLOSED');
const closedEvents=(await expect(200,'/staffing/proposals/'+proposal.id+'/history',hr.token)).filter(it=>it.status==='CLOSED');
assert.equal(closedEvents.length,1);
assert.equal(closedEvents[0].reason,'EMPLOYEE_INACTIVE');
assert.equal(closedEvents[0].actorId,null);
await place(409,second,employee);
const cancelled=await expect(200,'/staffing/assignments/'+original.id+'/status',hr.token,'PUT',{
  status:'CANCELLED',reason:'QA release scope',version:original.version
});
assert.equal(cancelled.status,'CANCELLED');
await work(original.id,false);
await lock(employee,true);
await expect(401,'/my/skills',employee.token);
assert.equal((await expect(200,proposalPage,hr.token)).items[0].proposal.status,'CLOSED');
assert.equal((await expect(200,'/staffing/assignments?assignmentId='+original.id,hr.token)).items[0].status,'CANCELLED');
assert.equal((await place(201,second,employee)).allocation,100);
const outsideAssignment=await place(201,first,outside);
await lock(outside,false);
await work(outsideAssignment.id,true);

await mkdir('backend/target/release-qa',{recursive:true});
await writeFile('backend/target/release-qa/fixture.json',JSON.stringify({
  admin:'qa_admin',hr:hr.username,manager:replacement.username,employee:employee.username,
  fullName:employee.fullName, assignment:outsideAssignment.id, proposal:proposal.id
},null,2));
console.log('PASS Account and Approval search, scope restoration, history, Staff lock/Work Center/cancel, JWT');
