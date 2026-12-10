import assert from 'node:assert/strict';
// Run only on a fresh SkillPath QA instance on the dedicated test port.
const base = 'http://127.0.0.1:38087/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Set SKILLPATH_QA_ADMIN_PASSWORD for the fresh QA instance');
async function call(path, method='GET', token, body) {
 const response=await fetch(base+path,{method,headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)});
 const data=await response.text();return {status:response.status,data:data?JSON.parse(data):null};
}
async function ok(status,...args){const result=await call(...args);assert.equal(result.status,status,args[0]+': '+JSON.stringify(result.data));return result.data;}
const login=async username=>(await ok(200,'/auth/login','POST',null,{username,password})).token;
const admin=await login('qa_admin');
async function account(username,role){const user=await ok(201,'/users','POST',admin,{username,fullName:username,password,role});return {...user,token:await login(username)};}
const employee=await account('qa_employee','EMPLOYEE'), peer=await account('qa_peer','EMPLOYEE'), old=await account('qa_manager_a','MANAGER'), next=await account('qa_manager_b','MANAGER'), hr=await account('qa_hr','HR');
const assign=m=>ok(200,'/manager-assignments/'+employee.id,'PUT',admin,{managerId:m.id});
const submit=(skillId)=>ok(201,'/my/skill-requests','POST',employee.token,{skillId,selfLevel:5});
const review=(id,m)=>call('/approvals/'+id+'/manager-review','POST',m.token,{approve:true,evaluatedLevel:3});
await assign(old);
const raceRequest=await submit(2);
assert.equal((await ok(200,'/approvals','GET',next.token)).length,0);
const [decision]=await Promise.all([review(raceRequest.id,old),assign(next)]);
assert.ok([200,404].includes(decision.status),JSON.stringify(decision));
assert.equal((await review(raceRequest.id,old)).status,404);
const request=await submit(1);
assert.ok((await ok(200,'/approvals','GET',next.token)).some(x=>x.id===request.id));
assert.equal((await review(request.id,old)).status,404);
if(decision.status===404) assert.equal((await review(raceRequest.id,next)).status,200);
assert.equal((await review(request.id,next)).status,200);
console.log('PASS concurrent reassignment/review, old manager denied afterward, new manager in scope');
const payload={name:'Java Developer QA',description:'QA fixture',active:true,skills:[{skillId:1,level:4},{skillId:3,level:2}]};
await ok(401,'/positions');
await ok(403,'/positions','POST',employee.token,payload);
await ok(400,'/positions','POST',hr.token,{...payload,skills:[payload.skills[0],payload.skills[0]]});
const {position}=await ok(201,'/positions','POST',hr.token,payload);
await ok(403,'/positions/'+position.id+'/gap','GET',old.token);
await ok(403,'/positions/'+position.id+'/gap','GET',hr.token);
const path='/positions/'+position.id+'/gap';
let gap=await ok(200,path,'GET',employee.token);
assert.deepEqual(gap.skills.map(s=>s.status),['MISSING','MISSING']);
await ok(200,'/approvals/'+request.id+'/hr-review','POST',hr.token,{confirm:true,comment:'QA verified'});
gap=await ok(200,path,'GET',employee.token);
assert.equal(gap.skills.find(s=>s.skillId===1).confirmedLevel,3);
assert.equal(gap.skills.find(s=>s.skillId===1).gap,1);
assert.equal(gap.skills.find(s=>s.skillId===1).status,'NEED_IMPROVEMENT');
assert.equal((await ok(200,path,'GET',peer.token)).skills.find(s=>s.skillId===1).confirmedLevel,0);
await ok(200,'/positions/'+position.id,'PUT',hr.token,{...payload,skills:[{skillId:1,level:3}]});
assert.equal((await ok(200,path,'GET',employee.token)).coveragePercent,100);
await ok(200,'/positions/'+position.id,'PUT',hr.token,{...payload,skills:[]});
await ok(409,path,'GET',employee.token);
await ok(200,'/positions/'+position.id,'PUT',hr.token,{...payload,active:false});
await ok(404,path,'GET',employee.token);
assert.equal((await ok(200,'/positions','GET',employee.token)).length,0);
console.log('PASS role restrictions, duplicates, pending exclusion, HR-confirmed gap, isolation, edit, empty and inactive');
