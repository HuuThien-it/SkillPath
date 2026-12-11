import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:38088/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Run on the isolated QA instance at port 38088');
const tag = process.env.SKILLPATH_QA_TAG ?? Date.now().toString(36);
assert.match(tag, /^[a-z0-9]{1,12}$/);

function call(path, token, method = 'GET', body) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  return fetch(base + path, { method, headers, body });
}

async function expect(status, path, ...args) {
  const response = await call(path, ...args);
  assert.equal(response.status, status, path);
  if (response.headers.get('Content-Type')?.includes('json')) return response.json();
  return response.text();
}

const login = async username => (await expect(200, '/auth/login', null, 'POST', { username, password })).token;
const admin = await login('qa_admin');
async function account(role, name = role) {
  const username = 'srs_' + name.toLowerCase() + '_' + tag;
  const fullName = role === 'EMPLOYEE' ? '=QA Talent, ' + name + ' ' + tag : 'QA ' + name;
  const user = await expect(201, '/users', admin, 'POST', { username, fullName, password, role });
  const token = await login(username);
  await expect(200, '/profile/me', token, 'PUT', { fullName, email: username + '@skillpath.invalid', currentPassword: password });
  return { ...user, username, fullName, token };
}

const employee = await account('EMPLOYEE', 'GROWTH');
const peer = await account('EMPLOYEE', 'PEER');
const manager = await account('MANAGER');
const outsider = await account('MANAGER', 'OUTSIDER');
const hr = await account('HR');
const department = await expect(201, '/departments', admin, 'POST', { code: 'SRS_' + tag, name: 'QA Talent Lab ' + tag });
for (const actor of [employee, peer, manager, outsider]) {
  await expect(200, '/departments/members/' + actor.id, admin, 'PUT', { departmentId: department.id });
}
const assign = actor => expect(200, '/manager-assignments/' + employee.id, admin, 'PUT', { managerId: actor.id });
await assign(manager);

const request = await expect(201, '/my/skill-requests', employee.token, 'POST', { skillId: 1, selfLevel: 4 });
const approvals = '/approvals/' + request.id;
const returns = approvals + '/request-evidence';
const resubmit = '/my/skill-requests/' + request.id + '/resubmit';
const employeeRequest = async () => (await expect(200, '/my/skill-requests', employee.token)).find(row => row.id === request.id);
await expect(404, returns, outsider.token, 'POST', { comment: 'Outside scope' });
await expect(409, returns, hr.token, 'POST', { comment: 'Wrong stage' });
await expect(400, returns, manager.token, 'POST', { comment: '   ' });
const duplicateReturns = await Promise.all([1, 2].map(() => call(returns, manager.token, 'POST', { comment: 'Add a certificate' })));
assert.deepEqual(duplicateReturns.map(response => response.status).sort(), [200, 409]);
assert.equal((await employeeRequest()).status, 'EVIDENCE_MANAGER');
assert.equal((await employeeRequest()).managerComment, 'Add a certificate');
assert.equal((await expect(200, '/my/dashboard', employee.token)).evidenceRequested, 1);
assert.equal((await expect(200, '/manager/reports', manager.token)).summary.evidenceRequested, 1);
assert.equal((await expect(200, '/manager/reports', outsider.token)).summary.evidenceRequested, 0);
assert.equal((await expect(200, '/hr/reports?departmentId=' + department.id, hr.token)).departments[0].evidenceRequested, 1);
await expect(409, '/my/skill-requests', employee.token, 'POST', { skillId: 1, selfLevel: 2 });
await expect(409, resubmit, employee.token, 'POST');
await expect(404, resubmit, peer.token, 'POST');

function evidence(title, token = employee.token) {
  const body = new FormData();
  body.set('title', title);
  body.set('skillId', '1');
  body.set('requestId', String(request.id));
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
  body.set('file', new Blob([bytes]), 'evidence.png');
  return call('/evidence', token, 'POST', body);
}

assert.equal((await evidence('peer file', peer.token)).status, 404);
assert.equal((await evidence('QA Certificate')).status, 201);
const retries = await Promise.all([1, 2].map(() => call(resubmit, employee.token, 'POST')));
assert.deepEqual(retries.map(response => response.status).sort(), [204, 409]);
assert.equal((await employeeRequest()).status, 'PENDING_MANAGER');
await expect(200, approvals + '/manager-review', manager.token, 'POST', { approve: true, evaluatedLevel: 4 });
await expect(200, returns, hr.token, 'POST', { comment: 'Add issue date proof' });
assert.equal((await employeeRequest()).status, 'EVIDENCE_HR');
assert.equal((await employeeRequest()).hrComment, 'Add issue date proof');
assert.deepEqual(await expect(200, '/my/skills', employee.token), []);
assert.equal((await evidence('QA Issue Date')).status, 201);
await expect(204, resubmit, employee.token, 'POST');
assert.equal((await employeeRequest()).status, 'APPROVED_MANAGER');
await expect(200, approvals + '/hr-review', hr.token, 'POST', { confirm: true, comment: 'Verified' });
assert.deepEqual((await employeeRequest()).history.map(entry => entry.decision),
  ['EVIDENCE_REQUESTED', 'RESUBMITTED', 'APPROVED', 'EVIDENCE_REQUESTED', 'RESUBMITTED', 'CONFIRMED']);
assert.equal((await expect(200, '/my/skills', employee.token))[0].level, 4);
const original = await expect(200, '/evidence', employee.token);
assert.equal((await evidence('Should not attach')).status, 409);
assert.deepEqual(await expect(200, '/evidence', employee.token), original);
console.log('PASS Evidence request, both resubmission paths, concurrent transitions, ownership, history and HR confirmation');

const position = await expect(201, '/positions', hr.token, 'POST', {
  name: 'QA Java ' + tag, description: 'QA position', active: true, skills: [{ skillId: 1, level: 4 }]
});
await expect(200, '/employee-positions/' + employee.id, hr.token, 'PUT', { positionId: position.position.id });
assert.ok((await expect(200, '/positions/recommendations', employee.token)).some(row => row.position.id === position.position.id));
await expect(201, '/my/projects', employee.token, 'POST', {
  name: 'Royal Talent', projectRole: 'QA analyst', startedOn: '2025-01-01', endedOn: '2025-03-01',
  description: 'Search QA project', technologies: 'Java Spring Boot', status: 'COMPLETED',
  outcome: 'QA result', skillIds: [1]
});
const search = '/people-search';
const criteria = { name: 'Talent, GROWTH', department: department.name, position: 'QA Java ' + tag,
  skillId: 1, minLevel: 4, certificate: 'QA Certificate', project: 'Royal Talent', technology: 'Spring', projectSkillId: 1 };
const params = new URLSearchParams(criteria);
await expect(403, search, employee.token);
assert.equal((await expect(200, search + '?' + params, hr.token)).total, 1);
assert.equal((await expect(200, search + '?' + params, manager.token)).items[0].employeeId, employee.id);
assert.equal((await expect(200, search + '?' + params + '&size=1&page=1', manager.token)).items.length, 0);
assert.equal((await expect(200, search + '?' + params, outsider.token)).total, 0);
assert.match(await expect(200, search + '/export?' + params, manager.token), /"'=QA Talent, GROWTH/);
await expect(204, search + '/saved', manager.token, 'POST', { label: 'QA talent search', criteria });
const [saved] = await expect(200, search + '/saved', manager.token);
assert.deepEqual(saved.criteria, criteria);
assert.deepEqual(await expect(200, search + '/saved', outsider.token), []);
await expect(404, search + '/saved/' + saved.id, outsider.token, 'DELETE');
await assign(outsider);
assert.equal((await expect(200, search + '?' + new URLSearchParams(saved.criteria), manager.token)).total, 0);
assert.doesNotMatch(await expect(200, search + '/export?' + params, manager.token), /GROWTH/);
await assign(manager);
console.log('PASS FR-13 recommendation, UC-11 combined filters, pagination, CSV escaping and scope after reassignment');

const cycles = '/assessment-cycles';
const date = days => new Date(Date.now() + (7 * 3600000) + days * 86400000).toISOString().slice(0, 10);
const cycleData = { name: 'Chu kỳ QA ' + tag, startsOn: date(-1), endsOn: date(7), departmentIds: [department.id] };
await expect(403, cycles, manager.token, 'POST', cycleData);
await expect(400, cycles, hr.token, 'POST', { ...cycleData, endsOn: date(-2) });
const cycle = await expect(201, cycles, hr.token, 'POST', cycleData);
await expect(409, cycles, hr.token, 'POST', cycleData);
const members = cycles + '/' + cycle.id + '/members';
const reviews = members + '/' + employee.id + '/reviews';
assert.equal((await expect(200, members + '?incomplete=true', hr.token)).length, 2);
assert.equal((await expect(200, members, manager.token)).length, 1);
await expect(404, reviews, outsider.token);
await expect(404, reviews, outsider.token, 'POST', { skillId: 1, level: 1 });
await expect(403, reviews, hr.token, 'POST', { skillId: 1, level: 1 });
await expect(400, reviews, manager.token, 'POST', { skillId: 1, level: 6 });
const assessments = await Promise.all([1, 2].map(() => call(reviews, manager.token, 'POST', { skillId: 1, level: 2 })));
assert.deepEqual(assessments.map(response => response.status).sort(), [204, 409]);
assert.equal((await expect(200, reviews, hr.token))[0].level, 2);
assert.equal((await expect(200, cycles, hr.token)).find(row => row.id === cycle.id).completed, 1);
assert.equal((await expect(200, members + '?incomplete=true', hr.token))[0].employeeId, peer.id);
assert.equal((await expect(200, '/my/skills', employee.token))[0].level, 4);
console.log('PASS BR-07 cycle creation, validation, scope, completion, history and official skill isolation');

const taxonomy = '/skill-taxonomy';
await expect(403, taxonomy + '/4', manager.token, 'PUT', { label: 'Invalid', description: '' });
await expect(204, taxonomy + '/4', hr.token, 'PUT', { label: 'Cấp 4 QA', description: 'Đánh giá mẫu trong QA' });
assert.equal((await expect(200, taxonomy, employee.token)).find(row => row.code === '4').label, 'Cấp 4 QA');
await expect(404, taxonomy + '/6', hr.token, 'PUT', { label: 'Cấp 6', description: '' });
console.log('PASS FR-04 fixed taxonomy codes, HR-only write and employee read');
