import assert from 'node:assert/strict';

// Run after test-hr-v2-qa.mjs on the isolated MySQL QA backend.
const base = 'http://127.0.0.1:38088/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);

async function call(path, token, method = 'GET', body) {
  return fetch(base + path, {
    method,
    headers: {'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {})},
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

async function expect(status, path, ...args) {
  const response = await call(path, ...args);
  assert.equal(response.status, status, path);
  return response.headers.get('content-type')?.includes('json') ? response.json() : response.text();
}

const login = username => expect(200, '/auth/login', null, 'POST', {username, password}).then(result => result.token);
const [admin, hr, employee, manager, outsider] = await Promise.all(
  ['qa_admin', 'qa_hr', 'qa_employee', 'qa_manager_b', 'qa_manager_a'].map(login));

const managerPaths = ['/manager/employees', '/manager/reports', '/manager/reports.csv',
  '/manager/training-needs', '/approvals/manager'];
for (const path of managerPaths) {
  await expect(401, path);
  for (const token of [admin, hr, employee]) await expect(403, path, token);
}
await expect(400, '/manager/employees?size=51', manager);
await expect(400, '/manager/employees?minLevel=6', manager);
const listing = await expect(200, '/manager/employees?size=1&certificate=QA%20Java&skillId=1&minLevel=3', manager);
assert.equal(listing.total, 1);
assert.equal((await expect(200, '/manager/employees?size=1&page=1', manager)).items.length, 0);
const [person] = listing.items;
const profileUrl = '/manager/employees/' + person.id;
const profile = await expect(200, profileUrl, manager);
assert.ok(profile.gaps.length && profile.roadmaps.length);
assert.ok(profile.skills.some(skill => skill.id === 1 && skill.level === 3));
const evidenceUrl = '/evidence/' + profile.certificates[0].id + '/file';
const target = profile.roadmaps.find(item => item.positionName === 'Java Developer QA');
const roadmapUrl = '/roadmaps/' + target.id;
assert.ok((await (await call(evidenceUrl, manager)).arrayBuffer()).byteLength > 0);
const roadmap = await expect(200, roadmapUrl, manager);
await expect(200, roadmapUrl + '/courses', manager);
await expect(403, roadmapUrl + '/steps/' + roadmap.steps[0]?.id, manager, 'PUT', {progress: 100, version: 0});
for (const path of [profileUrl, evidenceUrl, roadmapUrl, roadmapUrl + '/courses']) {
  await expect(404, path, outsider);
}
assert.equal((await expect(200, '/manager/reports', outsider)).summary.employees, 0);
assert.equal((await expect(200, '/approvals/manager', outsider)).total, 0);

const currentFramework = '/positions/' + person.positionId;
const trainingFramework = {
  name: person.position, active: true, skills: [{skillId: 2, level: 3}, {skillId: 5, level: 2}]
};
await expect(200, currentFramework, hr, 'PUT', trainingFramework);
const needs = await expect(200, '/manager/training-needs?positionId=' + person.positionId, manager);
assert.deepEqual(needs.map(need => need.skillId), [5]);

const proposal = await expect(201, '/my/skill-requests', employee, 'POST', {skillId: 5, selfLevel: 3});
const reviewUrl = '/approvals/' + proposal.id + '/manager-review';
const review = {approve: true, evaluatedLevel: 2, comment: 'QA skill evaluation'};
await expect(400, reviewUrl, manager, 'POST', {...review, evaluatedLevel: 6});
await expect(400, reviewUrl, manager, 'POST', {approve: false, comment: ' '});
await expect(404, reviewUrl, outsider, 'POST', review);
const filtered = status => expect(200, '/approvals/manager?employee=QA_EMPLOYEE&skillId=5&status=' + status, manager);
assert.deepEqual((await filtered('PENDING_MANAGER')).items.map(x => x.proposal.id), [proposal.id]);
const metrics = () => expect(200, '/manager/reports?q=qa_employee', manager);
const before = await metrics();
assert.equal(before.summary.employees, 1);
assert.equal(before.summary.active, 1);
assert.equal(before.summary.pendingManager, 1);
assert.equal(before.summary.pendingHr, 0);
assert.equal(before.positions[0].id, person.positionId);
assert.equal(before.departments[0].id, person.departmentId);
const replies = await Promise.all([1, 2].map(() => call(reviewUrl, manager, 'POST', review)));
assert.deepEqual(replies.map(reply => reply.status).sort(), [200, 409]);
const inHr = await metrics();
assert.equal(inHr.summary.pendingManager, 0);
assert.equal(inHr.summary.pendingHr, 1);
assert.equal(inHr.summary.confirmed, before.summary.confirmed);
assert.equal(inHr.summary.missing, before.summary.missing);
assert.equal((await filtered('APPROVED_MANAGER')).items[0].history.length, 1);
await expect(200, '/approvals/' + proposal.id + '/hr-review', hr, 'POST',
  {confirm: true, comment: 'QA confirmed level'});
const after = await metrics();
assert.equal(after.summary.confirmed, before.summary.confirmed + 1);
assert.ok(after.summary.missing < before.summary.missing);
assert.deepEqual((await filtered('CONFIRMED_HR')).items[0].history.map(x => x.stage), ['MANAGER', 'HR']);
assert.equal((await expect(200, profileUrl, manager)).skills.find(skill => skill.id === 5).level, 2);
assert.deepEqual(await expect(200, roadmapUrl, manager), roadmap);

const rejectedProposal = await expect(201, '/my/skill-requests', employee, 'POST', {skillId: 5, selfLevel: 3});
await expect(200, '/approvals/' + rejectedProposal.id + '/manager-review', manager, 'POST',
  {approve: false, comment: 'QA evidence insufficient'});
const rejected = (await filtered('REJECTED')).items.find(item => item.proposal.id === rejectedProposal.id);
assert.equal(rejected.history[0].comment, 'QA evidence insufficient');
assert.equal((await metrics()).summary.confirmed, after.summary.confirmed);

await expect(403, '/manager-assignments/' + person.id, manager, 'PUT', {managerId: person.id});
await expect(403, '/departments/members/' + person.id, manager, 'PUT', {departmentId: person.departmentId});
const account = await expect(201, '/users', admin, 'POST', {
  username: 'qa_manager_csv', fullName: '=QA, báo cáo', password, role: 'EMPLOYEE'
});
const move = (id, departmentId) => expect(200, '/departments/members/' + id, admin, 'PUT', {departmentId});
await move(account.id, person.departmentId);
const accounts = await expect(200, '/users', admin);
const current = accounts.find(user => user.username === 'qa_manager_b');
await expect(200, '/manager-assignments/' + account.id, admin, 'PUT', {managerId: current.id});
assert.equal((await expect(200, '/manager/employees?size=1&page=1', manager)).items.length, 1);
const csv = await expect(200, '/manager/reports.csv', manager);
assert.match(csv, /"'=QA, báo cáo"/);
assert.doesNotMatch(csv, /qa_peer/);
assert.doesNotMatch(await expect(200, '/manager/reports.csv', outsider), /báo cáo/);
const newDept = await expect(201, '/departments', admin, 'POST', {code: 'MANAGER_QA', name: 'Manager QA transfer'});
await move(account.id, newDept.id);
await expect(404, '/manager/employees/' + account.id, manager);
assert.doesNotMatch(await expect(200, '/manager/reports.csv', manager), /báo cáo/);

await move(person.id, newDept.id);
for (const path of [profileUrl, evidenceUrl, roadmapUrl, roadmapUrl + '/courses']) await expect(404, path, manager);
assert.equal((await expect(200, '/manager/reports', manager)).summary.employees, 0);
assert.equal((await expect(200, '/manager/training-needs', manager)).length, 0);
assert.equal((await expect(200, '/approvals/manager', manager)).total, 0);
await move(person.id, person.departmentId);
assert.equal((await metrics()).summary.employees, 1);
console.log('PASS Manager MySQL QA: scoped directory, evidence/roadmap, queue/history, concurrent review, HR-only confirmation, reports/CSV and scope revocation');
