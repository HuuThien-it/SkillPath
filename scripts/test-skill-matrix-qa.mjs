import assert from 'node:assert/strict';

const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Use the isolated matrix QA backend at 127.0.0.1:38131.');
const base = 'http://127.0.0.1:38131/api';
const tag = process.env.SKILLPATH_QA_TAG ?? 'matrix';
assert.match(tag, /^[a-z0-9]{1,12}$/);

async function request(status, path, token, method = 'GET', body) {
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {method, headers, body: body && JSON.stringify(body)});
  const text = await response.text();
  assert.equal(response.status, status, path + ' ' + text);
  return response.headers.get('Content-Type')?.includes('json') ? JSON.parse(text) : text;
}
const login = async username => (await request(200, '/auth/login', null, 'POST', {username, password})).token;
const admin = await login('qa_admin');
async function user(role, key, fullName = 'Matrix ' + key) {
  const username = 'mx_' + key + '_' + tag;
  const result = await request(201, '/users', admin, 'POST', {username, password, role, fullName});
  return {...result, username, token: await login(username)};
}

const [first, second, third, manager, outsider, hr] = await Promise.all([
  user('EMPLOYEE', 'a', '=Matrix, Twin "' + tag + '"'), user('EMPLOYEE', 'b', '=Matrix, Twin "' + tag + '"'),
  user('EMPLOYEE', 'c', 'Matrix Other ' + tag), user('MANAGER', 'manager'), user('MANAGER', 'other'), user('HR', 'hr')
]);
const department = await request(201, '/departments', admin, 'POST', {name: 'Matrix Lab ' + tag, code: 'MXL_' + tag});
const otherDepartment = await request(201, '/departments', admin, 'POST', {name: 'Matrix Remote ' + tag, code: 'MXR_' + tag});
const move = (actor, d) => request(200, '/departments/members/' + actor.id, admin, 'PUT', {departmentId: d.id});
for (const actor of [first, second, third, manager, outsider]) await move(actor, department);
const assign = (actor, owner = manager) => request(200, '/manager-assignments/' + actor.id, admin, 'PUT', {managerId: owner.id});
await assign(first);
await assign(second);
await assign(third, outsider);
const propose = (actor, skillId, selfLevel) => request(201, '/my/skill-requests', actor.token, 'POST', {skillId, selfLevel});
async function assess(actor, skillId, level, confirm = true) {
  const {id} = await propose(actor, skillId, level);
  await request(200, '/approvals/' + id + '/manager-review', manager.token, 'POST', {approve: true, evaluatedLevel: level});
  if (confirm) await request(200, '/approvals/' + id + '/hr-review', hr.token, 'POST', {confirm: true, comment: 'Matrix QA'});
}
await assess(first, 1, 3);
await assess(second, 1, 1);
await assess(first, 2, 5, false);
await propose(second, 2, 5);

const position = (await request(201, '/positions', hr.token, 'POST', {
  name: 'Matrix Engineer ' + tag, active: true, skills: [{skillId: 1, level: 3}, {skillId: 2, level: 2}]
})).position;
for (const actor of [first, second]) {
  await request(200, '/employee-positions/' + actor.id, hr.token, 'PUT', {positionId: position.id});
}
const courseTitle = 'Matrix Spring ' + tag;
await request(201, '/courses', hr.token, 'POST', {title: courseTitle, skillId: 2, targetLevel: 2, active: true});
const filters = new URLSearchParams({department: department.name ?? 'Matrix Lab ' + tag, skillIds: '1,2'});
const matrix = '/skill-matrix';
const get = (token, query = '', status = 200) => request(status, matrix + '?' + filters + query, token);

await get(undefined, '', 401);
await get(first.token, '&employeeId=' + second.id, 403);
await request(403, matrix + '/export.csv?' + filters, first.token);
await get(admin, '&employee=Twin', 400);
await get(admin, '&holdersOf=1', 400);
await get(hr.token, '&threshold=6', 400);
await get(hr.token, '&size=101', 400);
await get(hr.token, '&skillIds=-1', 400);

const aggregate = await get(admin);
assert.equal(aggregate.rows, undefined);
assert.equal(aggregate.employeePage, undefined);
assert.deepEqual([aggregate.summary.employees, aggregate.summary.skills, aggregate.summary.met, aggregate.summary.pairs], [3, 2, 1, 6]);
assert.equal(aggregate.summary.coverage, 16.67);
assert.deepEqual([aggregate.summary.zero, aggregate.summary.single], [1, 1]);
assert.deepEqual(aggregate.summary.position.coverage, {employees: 2, needsDevelopment: 2, met: 1, required: 4, coverage: 25});
const complete = await get(hr.token, '&positionRows=true');
const java = complete.columns.find(column => column.id === 1);
assert.deepEqual([java.met, java.below, java.unconfirmed, java.exposure], [1, 1, 1, 'SINGLE']);
const pending = complete.columns.find(column => column.id === 2);
assert.deepEqual([pending.met, pending.below, pending.unconfirmed, pending.exposure], [0, 0, 3, 'ZERO']);
assert.ok(complete.summary.position.courses.some(entry => entry.title === courseTitle));
assert.equal(complete.rows.find(row => row.id === first.id).positionCoverage, 50);
assert.equal(complete.rows.find(row => row.id === third.id).positionCoverage, null);
assert.equal(complete.rows.find(row => row.id === first.id).levels[2], undefined);
assert.deepEqual((await request(200, '/my/skills', first.token)).map(s => s.level), [3]);
assert.equal((await request(200, '/positions/' + position.id + '/gap', first.token)).coveragePercent, 50);
assert.ok(!(await request(200, '/positions/recommendations', first.token)).some(match => match.position.id === position.id));
for (let threshold = 1; threshold <= 5; threshold++) {
  const result = await get(hr.token, '&threshold=' + threshold);
  assert.equal(result.summary.met, threshold === 1 ? 2 : threshold <= 3 ? 1 : 0);
}
const [page0, page1, page2] = await Promise.all([0, 1, 2].map(page => get(hr.token, '&size=1&page=' + page)));
assert.deepEqual(page0.summary, page1.summary);
assert.deepEqual(page1.summary, page2.summary);
assert.deepEqual([page0.rows[0].id, page1.rows[0].id], [first.id, second.id].sort((a, b) => a - b));
assert.equal(page2.rows[0].id, third.id);
assert.equal((await get(hr.token, '&skillPage=1')).columns.length, 0);
assert.deepEqual((await get(hr.token, '&position=Engineer&employee=Twin&category=TECHNICAL&skill=JAVA')).columns.map(s => s.id), [1]);
const noPeople = await get(hr.token, '&employee=NoMatchingName');
assert.equal(noPeople.summary.coverage, null);
assert.equal(noPeople.summary.zero, 0);
assert.equal((await get(hr.token, '&skill=NoMatchingSkill')).summary.coverage, null);

const managerData = await get(manager.token);
assert.equal(managerData.summary.employees, 2);
assert.deepEqual((await get(manager.token, '&holdersOf=1')).rows.map(row => row.id), [first.id]);
assert.deepEqual((await get(manager.token, '&holdersOf=1&belowTarget=true')).rows.map(row => row.id), [second.id]);
await get(manager.token, '&belowTarget=true', 400);
assert.deepEqual((await get(outsider.token)).rows.map(row => row.id), [third.id]);
await request(404, '/manager/employees/' + third.id, manager.token);
const csv = token => request(200, matrix + '/export.csv?' + filters, token);
assert.ok((await csv(manager.token)).includes('"\'=Matrix, Twin ""' + tag + '"""'));
assert.ok(!(await csv(manager.token)).includes('Matrix Other'));
assert.ok(!(await csv(admin)).includes('Twin'));
assert.ok((await csv(hr.token)).includes('Matrix Other'));

for (let attempt = 0; attempt < 4; attempt++) {
  const owner = attempt % 2 === 0 ? outsider : manager;
  const [snapshot] = await Promise.all([get(manager.token), assign(first, owner)]);
  assert.equal(snapshot.summary.employees, snapshot.rows.length);
  assert.equal(snapshot.summary.met, snapshot.rows.filter(row => row.levels[1] >= 3).length);
}
await assign(first, outsider);
assert.ok(!(await csv(manager.token)).includes('\r\n' + first.id + ','));
assert.equal((await get(manager.token)).summary.met, 0);
await move(second, otherDepartment);
assert.equal((await get(manager.token)).summary.employees, 0);
await request(200, '/users/' + third.id + '/status', admin, 'PUT', {active: false});
assert.equal((await get(outsider.token)).summary.employees, 1);
assert.equal((await get(hr.token)).summary.employees, 1);
await move(second, department);
await assign(first);
await request(200, '/users/' + third.id + '/status', admin, 'PUT', {active: true});
console.log('PASS Matrix API scope, lock/transfer/reassignment, official data, nulls, thresholds, filters, position coverage, pagination and CSV.');
