import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {writeFile} from 'node:fs/promises';

const origin = process.env.SKILLPATH_ONBOARDING_QA_API ?? 'http://127.0.0.1:18091/api';
assert.ok(['http://127.0.0.1:18091/api', 'http://127.0.0.1:18092/api', 'http://127.0.0.1:18117/api'].includes(origin));
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Set the QA-only admin password');
const tag = Date.now().toString(36);
const adminUsername = process.env.SKILLPATH_QA_ADMIN_USERNAME ?? 'qa_v321_admin';
async function call(path, token, method = 'GET', payload) {
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (payload !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(origin + path, {method, headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000)});
  const content = await response.text();
  return {status: response.status, body: content && response.headers.get('content-type')?.includes('json') ? JSON.parse(content) : content};
}
async function expect(status, path, ...args) {
  const result = await call(path, ...args);
  assert.equal(result.status, status, path + ': ' + JSON.stringify(result.body));
  return result.body;
}
const login = async username => (await expect(200, '/auth/login', null, 'POST', {username, password})).token;
const admin = await login(adminUsername);
async function create(role, handle, fullName) {
  const username = 'onb_' + handle + '_' + tag;
  const account = await expect(201,'/users', admin, 'POST', {username, password, fullName, role});
  return {...account, token: await login(username)};
}
const employee = await create('EMPLOYEE','tanvlog','Nguyễn Duy Tân ' + tag);
const duplicate = await create('EMPLOYEE','tanother', employee.fullName);
const quyen = await create('EMPLOYEE','quyen','Nguyễn Thị Quyên ' + tag);
const manager = await create('MANAGER','manager','Quản lý QA ' + tag);
const second = await create('MANAGER','other','Quản lý thứ hai ' + tag);
const hr = await create('HR','hr','Nhân sự QA ' + tag);
const department = await expect(201, '/departments', admin, 'POST', {code:'ON_' + tag, name:'QA Tiếp nhận ' + tag});
const empty = await expect(201, '/departments', admin, 'POST', {code:'EMPTY_' + tag, name:'QA Chưa có quản lý ' + tag});
const move = (account, dept) => expect(200, '/departments/members/' + account.id, admin, 'PUT', {departmentId: dept.id});
const picker = (q, token = admin) => expect(200, '/users/picker?q=' + encodeURIComponent(q), token);
for (const term of ['Tân ' + tag, 'Tan ' + tag, 'TÂN ' + tag]) {
  assert.deepEqual((await picker(term)).items.map(row => row.id), [employee.id, duplicate.id]);
}
for (const term of ['tanvlog_' + tag, employee.username]) assert.ok((await picker(term)).items.some(row => row.id === employee.id));
for (const term of ['Quyên ' + tag, 'quyen ' + tag, quyen.username]) assert.ok((await picker(term)).items.some(row => row.id === quyen.id));
assert.ok((await picker('Q')).items.length);
assert.equal((await picker('%_')).items.length, 0);
await expect(403, '/users/picker?q=Tân', manager.token);
for (let index = 0; index < 21; index++) {
  await expect(201, '/users', admin, 'POST', {
    username: 'onb_page_' + tag + '_' + index, password, fullName: 'Phân trang ' + tag, role: 'EMPLOYEE'
  });
}
const pagedQuery = '/users/picker?q=' + encodeURIComponent('phan trang ' + tag);
const first = await expect(200, pagedQuery, admin);
const last = await expect(200, pagedQuery + '&page=1', admin);
assert.equal(first.items.length,20);
assert.equal(first.more,true);
assert.equal(last.items.length,1);
assert.equal(last.more,false);
assert.ok(!first.items.some(row => row.id === last.items[0].id));
const onboarding = (q, tail = '') => expect(200, '/work-center?area=ONBOARDING&q=' + encodeURIComponent(q) + tail, admin);
const need = await onboarding(employee.username);
assert.equal(need.total, 1);
assert.match(need.items[0].detail, /Chưa xếp phòng · Chưa có Manager hợp lệ/);
assert.match(need.items[0].path, new RegExp('employeeId=' + employee.id + '$'));
assert.equal((await onboarding('Tan ' + tag, '&size=1&page=1')).total, 2);
assert.equal((await onboarding('Tan ' + tag, '&size=1&page=1')).items.length, 1);
const path = '/manager-assignments/' + employee.id;
const context = () => expect(200, path, admin);
assert.equal((await context()).employee.departmentId, null);
await move(employee, department);
assert.deepEqual((await context()).managers, []);
await move(manager, department);
await move(second, department);
await expect(200, '/users/' + second.id + '/status', admin, 'PUT', {active:false});
assert.deepEqual((await context()).managers.map(row => row.id), [manager.id]);
await expect(400, path, admin, 'PUT', {managerId: second.id});
const snapshot = {departmentId: department.id, assignedAt: null};
await expect(200, path, admin, 'PUT', {managerId:manager.id,snapshot});
await expect(200, path, admin, 'PUT', {managerId:manager.id,snapshot});
assert.equal((await context()).assignmentActive,true);
assert.equal((await onboarding(employee.username)).total,0);
await expect(200, '/users/' + manager.id + '/status', admin, 'PUT', {active:false});
assert.equal((await context()).assignmentActive,false);
assert.equal((await onboarding(employee.username)).total,1);
await expect(200, '/users/' + manager.id + '/status', admin, 'PUT', {active:true});
assert.equal((await onboarding(employee.username)).total,0);
manager.token = await login(manager.username);
const startsOn = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const endsOn = new Date(Date.parse(startsOn + 'T00:00:00Z') + 86400000 * 30).toISOString().slice(0,10);
const project = await expect(201,'/staffing/projects',hr.token,'POST',{code:'ONB-' + tag,name:'Dự án QA ' + tag,published:true,startsOn,endsOn});
const projectPath = '/staffing/projects/' + project.id;
const {role} = await expect(201,projectPath+'/roles',hr.token,'POST',{name:'Kỹ sư QA',startsOn,endsOn,seats:2,recruiting:true,requirements:[]});
await expect(200,projectPath+'/status',hr.token,'PUT',{status:'OPEN',version:project.version});
await expect(204,'/staffing/roles/' + role.id + '/proposals/' + employee.id,manager.token,'PUT');
await expect(200, '/users/' + second.id + '/status', admin, 'PUT', {active:true});
await expect(409,path,admin,'PUT',{managerId:second.id,snapshot});
const current = await context();
await expect(200,path,admin,'PUT',{managerId:second.id,snapshot:{departmentId:department.id,assignedAt:current.assignment.assignedAt}});
second.token = await login(second.username);
await expect(204,'/staffing/roles/' + role.id + '/proposals/' + employee.id,second.token,'PUT');
const proposalPath = '/staffing/proposals?search=' + employee.username;
assert.equal((await expect(200,proposalPath,hr.token)).items[0].proposal.status,'PENDING');
await move(employee,empty);
assert.equal((await context()).assignmentActive,false);
assert.deepEqual((await context()).managers,[]);
assert.equal((await onboarding(employee.username)).total,1);
const closed = (await expect(200,proposalPath,hr.token)).items.map(row => row.proposal);
assert.deepEqual(closed.map(row => row.status),['CLOSED','CLOSED']);
assert.ok(closed.every(row => row.closureReason === 'MANAGER_SCOPE_REVOKED'));
assert.equal((await expect(200,'/staffing/my-proposals',second.token)).total,0);
await move(employee,department);
assert.deepEqual((await expect(200,proposalPath,hr.token)).items.map(row => row.proposal.status),['CLOSED','CLOSED']);

async function notices(account, kind, expected) {
  const token = await login(account.username);
  for (let i=0; i<50; i++) {
    const page = await expect(200,'/notifications?kind=' + kind,token);
    if (page.total >= expected) { assert.equal(page.total,expected); return; }
    await delay(300);
  }
  assert.fail('Missing ' + kind + ' for QA account');
}
await notices(employee,'ORG_MANAGER_CHANGED',2);
await notices(manager,'ORG_MANAGER_RESPONSIBILITY',2);
await notices(second,'ORG_MANAGER_RESPONSIBILITY',1);
const fixturePath = origin.endsWith(':18092/api')
  ? 'backend/target/full-system-audit/admin-onboarding-qa.json'
  : 'backend/target/admin-onboarding-qa.json';
await writeFile(fixturePath, JSON.stringify({
  tag, adminUsername, employee, duplicate, quyen, empty, department
}, (key, value) => key === 'token' ? undefined : value, 2));
console.log('PASS picker, duplicate names, Work Center, manager lock/snapshot, notification and migration 27 lifecycle');
