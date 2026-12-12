import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {expect,login,request} from './full-system-qa-http.mjs';

assert.equal(process.env.SKILLPATH_FULL_AUDIT_QA_API,'http://127.0.0.1:18097/api');
const root='backend/target/pr17-qa';
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const mysql=process.env.SKILLPATH_PR17_MYSQL;
assert.ok(mysql&&process.env.DB_USERNAME&&process.env.DB_PASSWORD,'Set the MySQL QA client and credentials');
const sql=statement=>execFileSync(mysql,['--no-defaults','--host=127.0.0.1','--user='+process.env.DB_USERNAME,
  '--database=skillpath_pr17_qa_20261213','--batch','--skip-column-names','--execute',statement],
  {encoding:'utf8',env:{...process.env,MYSQL_PWD:process.env.DB_PASSWORD}}).replaceAll('\r\n','\n').trim();
const delivery=(proposal, hr)=>sql(
  'SELECT d.channel,d.state,COALESCE(d.error_code,\'-\') FROM notification_channel_delivery d '+
  'JOIN notification_outbox n ON n.id=d.notification_id WHERE n.kind=\'STAFF_PROPOSAL_CREATED\' AND n.subject_id='+
  Number(proposal)+' AND n.recipient_id='+Number(hr)+' ORDER BY channel');
const expectNotice=async (token,proposal,visible)=>{
  const result=await expect(200,'/notifications?kind=STAFF_PROPOSAL_CREATED&size=50',token);
  assert.equal(result.items.some(item=>item.resourceId===proposal),visible);
};
const rejectProposal=(id,version,token)=>expect(200,'/staffing/proposals/'+id+'/decision',token,'PUT',
  {status:'NOT_SELECTED',version,reason:'QA review decision'});

if (process.argv.includes('--delivery')) {
  const f=JSON.parse(await readFile(root+'/fixture.json','utf8'));
  const hr=await login(f.hr,password);
  const dropped='EMAIL\tSKIPPED\tINELIGIBLE_RECIPIENT\nINAPP\tSKIPPED\tINELIGIBLE_RECIPIENT';
  const delivered='EMAIL\tSKIPPED\tINELIGIBLE_ADDRESS\nINAPP\tDONE\t-';
  for (let i=0;i<70;i++) {
    if (delivery(f.stale,f.hrId)===dropped && delivery(f.live,f.hrId)===delivered) break;
    if (i===69) assert.fail(JSON.stringify({stale:delivery(f.stale,f.hrId),live:delivery(f.live,f.hrId)}));
    await sleep(300);
  }
  await expectNotice(hr,f.stale,false);
  await expectNotice(hr,f.live,true);
  await rejectProposal(f.live,f.liveVersion,hr);
  await expectNotice(hr,f.live,true);
  const manager=await login(f.manager,password);
  for (let i=0;i<35;i++) {
    const data=await expect(200,'/notifications?kind=STAFF_PROPOSAL_RESULT&size=50',manager);
    if (data.items.some(item=>item.resourceId===f.stale)) break;
    if (i===34) assert.fail('Terminal result notification was not delivered to Manager');
    await sleep(300);
  }
  const [candidateName,candidateId,roleId]=sql('SELECT e.username,e.id,sp.role_id FROM staffing_proposals sp '+
    'JOIN user_accounts e ON e.id=sp.employee_id WHERE sp.id='+Number(f.live)).split('\t');
  const employee=await login(candidateName,password);
  const assignment=await expect(201,'/staffing/roles/'+roleId+'/assignments/'+candidateId,hr,'POST',{
    startsOn:f.startsOn,endsOn:f.endsOn,allocation:30
  });
  const skill=await expect(201,'/my/skill-requests',employee,'POST',{skillId:1,selfLevel:4});
  await expect(200,'/approvals/'+skill.id+'/manager-review',manager,'POST',{approve:true,evaluatedLevel:3});
  await expect(200,'/approvals/'+skill.id+'/hr-review',hr,'POST',{confirm:true,comment:'QA PR17'});
  for (let i=0;i<35;i++) {
    const notifications=await expect(200,'/notifications?size=50',employee);
    if (notifications.items.some(item=>item.kind==='STAFF_ASSIGN_CREATED'&&item.resourceId===assignment.id) &&
        notifications.items.some(item=>item.kind==='CONFIRMED'&&item.resourceId===skill.id)) break;
    if (i===34) assert.fail('Assignment or skill confirmation notification was not delivered');
    await sleep(300);
  }
  await writeFile(root+'/delivery.txt','Terminal before delivery:\n'+delivery(f.stale,f.hrId)+
    '\nActionable at delivery, then terminal:\n'+delivery(f.live,f.hrId)+'\n');
  console.log('PASS RabbitMQ late delivery, both channels, valid in-app, history, result, assignment and skill confirmation notifications');
} else {
  const admin=await login('qa_admin',password);
  const tag=Date.now().toString(36);
  async function actor(role,key) {
    const username='pr17_'+key+'_'+tag;
    const account=await expect(201,'/users',admin,'POST',{username,role,password,fullName:'QA PR17 '+key+' '+tag});
    return {...account,token:await login(username,password)};
  }
  const hr=await actor('HR','hr'), manager=await actor('MANAGER','mgr'), employee=await actor('EMPLOYEE','emp');
  const other=await actor('EMPLOYEE','other');
  const candidate=await actor('EMPLOYEE','candidate');
  for (const e of [employee,other,candidate]) await expect(200,'/manager-assignments/'+e.id,admin,'PUT',{managerId:manager.id});
  const lock=active=>expect(200,'/users/'+employee.id+'/status',admin,'PUT',{active});
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const date=n=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
  const range={startsOn:date(-6),endsOn:date(12)};
  const project=await expect(201,'/staffing/projects',hr.token,'POST',{
    code:'PR17-'+tag,name:'QA PR17 '+tag,published:true,...range
  });
  const roles=[];
  for (const name of ['Điều phối','Hoàn thành','Hủy','Đề xuất','Phân công mới']) {
    const result=await expect(201,'/staffing/projects/'+project.id+'/roles',hr.token,'POST',{
      name,seats:4,recruiting:true,requirements:[],...range
    });
    roles.push(result.role.id);
  }
  await expect(200,'/staffing/projects/'+project.id+'/status',hr.token,'PUT',{status:'OPEN',version:project.version});
  const [editRole,finishRole,cancelRole,proposeRole,newRole]=roles;
  const place=(status,role,allocation)=>expect(status,'/staffing/roles/'+role+'/assignments/'+employee.id,hr.token,
    'POST',{startsOn:date(-3),endsOn:date(5),allocation});
  const editable=await place(201,editRole,40);
  const complete=await place(201,finishRole,20);
  const cancel=await place(201,cancelRole,20);
  const assignmentPath='/staffing/assignments/'+editable.id;
  const read=async ()=>(await expect(200,'/staffing/assignments?assignmentId='+editable.id,hr.token)).items[0];
  const change=(status,before,patch)=>expect(status,assignmentPath,hr.token,'PUT',{
    startsOn:before.startsOn,endsOn:before.endsOn,allocation:before.allocation,version:before.version,...patch
  });
  await lock(false);
  await expect(401,'/profile/me',employee.token);
  assert.equal((await read()).employeeActive,false);
  await place(409,newRole,5);
  const reduced=await change(200,editable,{allocation:30});
  const narrowed=await change(200,reduced,{startsOn:date(-2),endsOn:date(4)});
  await change(409,editable,{allocation:10});
  await change(409,narrowed,{allocation:31});
  await change(409,narrowed,{startsOn:date(-3),allocation:20});
  await change(409,narrowed,{endsOn:date(5)});
  assert.equal((await read()).version,narrowed.version);
  assert.equal(sql('SELECT COUNT(*) FROM staffing_assignment_events WHERE assignment_id='+editable.id+
    ' AND action=\'UPDATED\''),'2');
  for (const [a,status] of [[complete,'COMPLETED'],[cancel,'CANCELLED']]) {
    const result=await expect(200,'/staffing/assignments/'+a.id+'/status',hr.token,'PUT',{
      status,version:a.version,actualStart:status==='COMPLETED'?date(-2):null,actualEnd:status==='COMPLETED'?day:null
    });
    assert.equal(result.status,status);
  }
  await lock(true);
  const enlarged=await change(200,narrowed,{allocation:35,startsOn:date(-3),endsOn:date(5)});
  const payload={startsOn:enlarged.startsOn,endsOn:enlarged.endsOn,version:enlarged.version};
  const concurrent=await Promise.all([
    lock(false),
    request(assignmentPath,hr.token,'PUT',{...payload,allocation:25}),
    request(assignmentPath,hr.token,'PUT',{...payload,allocation:24})
  ]);
  assert.deepEqual(concurrent.slice(1).map(r=>r.status).sort(),[200,409]);
  const final=await read();
  assert.equal(final.version,enlarged.version+1);
  assert.equal(final.employeeActive,false);
  await change(409,final,{allocation:final.allocation+1});
  for (const employeeId of [other.id,candidate.id]) {
    await expect(204,'/staffing/roles/'+proposeRole+'/proposals/'+employeeId,manager.token,'PUT');
  }
  const proposals=(await expect(200,'/staffing/proposals?search='+tag,hr.token)).items.map(row=>row.proposal);
  const stale=proposals.find(row=>row.employeeId===other.id);
  const live=proposals.find(row=>row.employeeId===candidate.id);
  assert.ok(stale&&live);
  await expect(200,'/staffing/proposals/'+live.id+'/decision',hr.token,'PUT',{status:'UNDER_REVIEW',version:live.version});
  const terminal=await rejectProposal(stale.id,stale.version,hr.token);
  assert.equal(terminal.status,'NOT_SELECTED');
  assert.equal(delivery(stale.id,hr.id),'');
  assert.equal(delivery(live.id,hr.id),'');
  await mkdir(root,{recursive:true});
  await writeFile(root+'/fixture.json',JSON.stringify({
    hr:hr.username,hrId:hr.id,manager:manager.username,assignment:editable.id,allocation:final.allocation,
    startsOn:final.startsOn,endsOn:final.endsOn,stale:stale.id,live:live.id,liveVersion:live.version+1
  },null,2));
  console.log('PASS assignment reductions, rejection, finish, unlock, race, version, audit, and held proposals');
}
