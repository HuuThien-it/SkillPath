import assert from 'node:assert/strict';
const base = 'http://127.0.0.1:38088/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Run after test-roadmap-qa.mjs on the isolated QA instance');

async function call(status, path, token, method = 'GET', body) {
  const response = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.text();
  assert.equal(response.status, status, path + ': ' + payload);
  return payload ? JSON.parse(payload) : null;
}
const login = async username => (await call(200, '/auth/login', null, 'POST', { username, password })).token;
const [hr, employee, peer, manager, outsider] =
  await Promise.all(['qa_hr', 'qa_employee', 'qa_peer', 'qa_manager_b', 'qa_manager_a'].map(login));
const dashboard = '/dashboard/competencies';
await call(401, dashboard);
await call(403, dashboard, employee);
async function counts(token) {
  return Object.fromEntries((await call(200, dashboard, token)).map(row => [row.label, row.count]));
}
const all = await counts(hr);
const scoped = await counts(manager);
const empty = await counts(outsider);
assert.equal(all.employees, 2);
assert.equal(scoped.employees, 1);
assert.equal(empty.employees, 0);
for (const result of [all, scoped]) {
  assert.equal(result.confirmed, 1);
  assert.equal(result['category:TECHNICAL'], 1);
  assert.equal(result['level:3'], 1);
  assert.equal(result['pending:PENDING_MANAGER'], 1);
  assert.equal(result['pending:APPROVED_MANAGER'], 1);
  assert.equal(result['roadmaps:complete'], 1);
}
assert.equal(all['gap:missing'], 1);
assert.equal(all['gap:met'], 2);
assert.equal(scoped['gap:missing'], undefined);
assert.equal(scoped['gap:met'], 2);
assert.equal(all.roadmaps, 3);
assert.equal(scoped.roadmaps, 2);
assert.equal(empty.roadmaps, 0);

const owned = (await call(200, '/roadmaps', employee)).find(row => row.positionName === 'Java Developer QA');
const course = { title: 'Java advanced QA', targetLevel: 4, skillId: 1, resourceUrl: 'https://example.org/java', active: true };
await call(403, '/courses', employee, 'POST', course);
await call(400, '/courses', hr, 'POST', { ...course, resourceUrl: 'javascript:alert(1)' });
await call(201, '/courses', hr, 'POST', course);
await call(201, '/courses', hr, 'POST', { ...course, title: 'Wrong target level QA', targetLevel: 3 });
const saved = (await call(200, '/courses', hr)).find(row => row.title === course.title);
const suggestions = '/roadmaps/' + owned.id + '/courses';
await call(404, suggestions, peer);
await call(404, suggestions, outsider);
const matching = await call(200, suggestions, employee);
assert.deepEqual(await call(200, suggestions, manager), matching);
assert.equal(matching.length, 1);
assert.equal(matching[0].courseId, saved.id);
assert.equal(matching[0].targetLevel, 4);
assert.match(matching[0].reason, /3\/5.*4\/5/);
assert.equal(matching[0].resourceUrl, course.resourceUrl);
await call(200, '/courses/' + saved.id, hr, 'PUT', { ...course, active: false });
assert.deepEqual(await call(200, suggestions, employee), []);

const me = '/employee-positions/me';
assert.equal((await call(200, me, employee)).positionId, null);
const employees = await call(200, '/employee-positions', hr);
const owner = employees.find(item => item.name === 'qa_employee');
const assign = '/employee-positions/' + owner.id;
await call(403, assign, manager, 'PUT', { positionId: owned.positionId });
await call(404, assign, hr, 'PUT', { positionId: 9999 });
await call(200, assign, hr, 'PUT', { positionId: owned.positionId });
await call(200, assign, hr, 'PUT', { positionId: owned.positionId });
assert.equal((await call(200, me, employee)).name, 'Java Developer QA');
assert.equal((await call(200, me, peer)).positionId, null);
console.log('PASS confirmed dashboard aggregate and scope, course authorization and match, deactivation, current position and isolation');
