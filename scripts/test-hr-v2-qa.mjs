import assert from 'node:assert/strict';

// Run after roadmap, evidence and competency QA scripts on the dedicated instance.
const base = 'http://127.0.0.1:38088/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Set SKILLPATH_QA_ADMIN_PASSWORD for the isolated QA instance');

async function call(path, token, method = 'GET', body) {
  return fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function expect(status, ...args) {
  const response = await call(...args);
  const payload = await response.text();
  assert.equal(response.status, status, args[0] + ': ' + payload);
  if (!payload) return null;
  return response.headers.get('content-type')?.includes('json') ? JSON.parse(payload) : payload;
}

const login = async username => (await expect(200, '/auth/login', null, 'POST', { username, password })).token;
const [admin, hr, employee, manager, outsider] = await Promise.all(
  ['qa_admin', 'qa_hr', 'qa_employee', 'qa_manager_b', 'qa_manager_a'].map(login));
for (const path of ['/hr/departments', '/hr/employees', '/hr/employees/1', '/approvals/hr',
  '/approvals/hr/skills', '/hr/training-needs', '/hr/reports', '/hr/reports.csv']) {
  await expect(401, path);
  for (const token of [employee, admin, manager]) await expect(403, path, token);
}
for (const path of ['/users', '/departments', '/manager-assignments', '/admin/dashboard']) {
  await expect(403, path, hr);
}
await expect(400, '/hr/employees?size=51', hr);

const employees = await expect(200, '/hr/employees?size=1', hr);
assert.equal(employees.total, 2);
assert.equal(employees.items.length, 1);
assert.notEqual(employees.items[0].id, (await expect(200, '/hr/employees?size=1&page=1', hr)).items[0].id);
const {items: [person]} = await expect(200, '/hr/employees?q=qa_employee&active=true&departmentId=0', hr);
assert.equal(person.assignmentStatus, 'ASSIGNED');
assert.equal(person.manager, 'qa_manager_b');

const dept = await expect(201, '/departments', admin, 'POST', { code: 'HR_QA', name: 'Engineering HR QA' });
const accounts = await expect(200, '/users', admin);
for (const id of [person.id, accounts.find(user => user.username === 'qa_manager_b').id]) {
  await expect(200, '/departments/members/' + id, admin, 'PUT', { departmentId: dept.id });
}
const profilePath = '/hr/employees/' + person.id;
const profile = await expect(200, profilePath, hr);
assert.equal(profile.employee.department, 'Engineering HR QA');
assert.equal(profile.employee.assignmentStatus, 'ASSIGNED');
assert.equal(profile.skills.find(skill => skill.id === 1).level, 3);
assert.ok(profile.certificates.some(file => file.title === 'QA Java certificate'));
const evidence = profile.certificates.find(file => file.title === 'QA Java certificate');
const download = await call('/evidence/' + evidence.id + '/file', hr);
assert.equal(download.status, 200);
assert.equal(download.headers.get('content-type'), 'image/png');
assert.equal((await download.arrayBuffer()).byteLength > 0, true);
await expect(404, '/evidence/' + evidence.id + '/file', outsider);
assert.ok(profile.gaps.length && profile.roadmaps.length);
assert.ok(!JSON.stringify(profile).match(/"passwordHash"|"sessionVersion"|"phone"|"email"/));
assert.equal((await expect(200, '/hr/employees?departmentId=' + dept.id, hr)).total, 1);

const newPosition = await expect(201, '/positions', hr, 'POST', { name: 'Training HR QA', active: true,
  skills: [{skillId: 2, level: 3}, {skillId: 5, level: 2}] });
const positionId = newPosition.position.id;
await expect(200, '/employee-positions/' + person.id, hr, 'PUT', {positionId});
assert.equal((await expect(200, profilePath, hr)).employee.positionId, positionId);
const params = '?departmentId=' + dept.id + '&positionId=' + positionId;
const needs = () => expect(200, '/hr/training-needs' + params, hr);
assert.deepEqual((await needs()).map(row => row.skillId).sort(), [2, 5]);
const before = await expect(200, '/hr/reports' + params, hr);
assert.equal(before.missingRequirements, 2);
assert.equal(before.departments[0].pendingManager, 1);
assert.equal(before.departments[0].pendingHr, 1);
assert.equal(before.departments[0].employees, 1);

const queue = status => expect(200, '/approvals/hr?departmentId=' + dept.id
  + '&skillId=2&employee=QA_EMPLOYEE&status=' + status, hr);
const {items: [pending], total} = await queue('APPROVED_MANAGER');
assert.equal(total, 1);
assert.equal(pending.history[0].stage, 'MANAGER');
const reviewPath = '/approvals/' + pending.proposal.id + '/hr-review';
await expect(403, reviewPath, manager, 'POST', { confirm: true, comment: 'QA result' });
await expect(400, reviewPath, hr, 'POST', { confirm: true, comment: ' ' });
const results = await Promise.all([1, 2].map(() =>
  call(reviewPath, hr, 'POST', { confirm: true, comment: 'QA evidence verified' })));
assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
const {items: [confirmed]} = await queue('CONFIRMED_HR');
assert.deepEqual(confirmed.history.map(entry => entry.stage), ['MANAGER', 'HR']);
assert.equal(confirmed.history[1].comment, 'QA evidence verified');
assert.equal((await expect(200, profilePath, hr)).skills.find(skill => skill.id === 2).level, 3);
assert.deepEqual((await needs()).map(row => row.skillId), [5]);
const after = await expect(200, '/hr/reports' + params, hr);
assert.equal(after.missingRequirements, 1);
assert.equal(after.departments[0].pendingHr, 0);
assert.equal(after.departments[0].confirmedSkills, 2);
const csv = await expect(200, '/hr/reports.csv' + params, hr);
assert.match(csv, /"Engineering HR QA","1","2","1","0","0","0","","1"/);

const {items: [git]} = await expect(200, '/approvals/hr?skillId=5&status=PENDING_MANAGER', hr);
await expect(200, '/approvals/' + git.proposal.id + '/manager-review', manager, 'POST',
  {approve: true, evaluatedLevel: 2});
const rejectPath = '/approvals/' + git.proposal.id + '/hr-review';
await expect(400, rejectPath, hr, 'POST', {confirm: false});
await expect(200, rejectPath, hr, 'POST', {confirm: false, comment: 'QA needs evidence'});
const {items: [rejected]} = await expect(200, '/approvals/hr?skillId=5&status=REJECTED', hr);
assert.equal(rejected.history[1].comment, 'QA needs evidence');
assert.equal((await expect(200, profilePath, hr)).skills.some(skill => skill.id === 5), false);
assert.deepEqual((await needs()).map(row => row.skillId), [5]);

await expect(200, '/positions/' + positionId, hr, 'PUT',
  {name: 'Training HR QA', active: false, skills: [{skillId: 2, level: 3}, {skillId: 5, level: 2}]});
assert.equal((await needs()).length, 0);
const retired = await expect(200, profilePath, hr);
assert.equal(retired.employee.positionId, positionId);
assert.ok(retired.gaps.some(gap => gap.position.id === positionId && !gap.position.active));
assert.deepEqual(retired.roadmaps, profile.roadmaps);
console.log('PASS HR directory, department scope, profile/evidence, training gaps, reports/CSV, approval history/concurrency and RBAC');

