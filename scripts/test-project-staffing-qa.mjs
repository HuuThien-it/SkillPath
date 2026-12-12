import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';

const base = 'http://127.0.0.1:38132/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Use the dedicated Staffing QA instance at port 38132');
const tag = process.env.SKILLPATH_QA_TAG ?? Date.now().toString(36);
assert.match(tag, /^[a-z0-9]{1,12}$/);
const prefix = '/staffing';

async function send(path, token, method = 'GET', body) {
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body)});
  const text = await response.text();
  return {status: response.status, data: text && response.headers.get('Content-Type')?.includes('json') ? JSON.parse(text) : text};
}
async function expect(status, path, ...args) {
  const result = await send(path, ...args);
  assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data));
  return result.data;
}
const login = async username => (await expect(200, '/auth/login', null, 'POST', {username, password})).token;
const admin = await login('qa_admin');
async function account(role, name, fullName) {
  const username = 'st_' + name + '_' + tag;
  const result = await expect(201, '/users', admin, 'POST', {username, fullName: fullName + ' ' + tag, role, password});
  return {...result, username, token: await login(username)};
}
const [hr, hr2, manager, other, alpha, bravo, charlie, delta] = await Promise.all([
  account('HR', 'hr', 'QA Tuyển dụng'), account('HR', 'hr2', 'QA Điều phối'),
  account('MANAGER', 'manager', 'QA Quản lý kỹ thuật'), account('MANAGER', 'other', 'QA Quản lý dự án'),
  account('EMPLOYEE', 'a', 'QA An Nguyễn'), account('EMPLOYEE', 'b', 'QA Bình Trần'),
  account('EMPLOYEE', 'c', 'QA Chi Lê'), account('EMPLOYEE', 'd', 'QA Duy Phạm')
]);
await expect(401, '/auth/login', null, 'POST', {username: alpha.username, password: 'invalid'});
const department = await expect(201, '/departments', admin, 'POST', {name: 'QA Kỹ thuật ' + tag, code: 'ST_' + tag});
const move = (employee, departmentId = department.id) =>
  expect(200, '/departments/members/' + employee.id, admin, 'PUT', {departmentId});
const managerPath = employee => '/manager-assignments/' + employee.id;
const changeManager = (employee, owner = manager) =>
  expect(200, managerPath(employee), admin, 'PUT', {managerId: owner.id});
for (const account of [manager, other, alpha, bravo, charlie, delta]) await move(account);
for (const employee of [alpha, bravo, charlie, delta]) await changeManager(employee);

async function official(employee, skillId, level, confirm = true) {
  const {id} = await expect(201, '/my/skill-requests', employee.token, 'POST', {skillId, selfLevel: 5});
  await expect(200, '/approvals/' + id + '/manager-review', manager.token, 'POST', {approve: true, evaluatedLevel: level});
  if (confirm) await expect(200, '/approvals/' + id + '/hr-review', hr.token, 'POST', {confirm: true, comment: 'QA xác nhận cấp chính thức'});
}
await official(alpha, 1, 5);
await official(alpha, 2, 4);
await official(bravo, 1, 4);
await official(bravo, 2, 5, false);
await official(charlie, 1, 3);
await official(delta, 1, 4);

const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date());
function offset(days) {
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
const range = {startsOn: offset(-14), endsOn: offset(30)};
const list = prefix + '/projects';
const pathFor = id => list + '/' + id;
const rolePath = role => prefix + '/roles/' + role.id;
const candidatePath = role => rolePath(role) + '/candidates';
const proposedPath = (role, employee) => rolePath(role) + '/proposals/' + employee.id;
const assignPath = (role, employee) => rolePath(role) + '/assignments/' + employee.id;
const assignmentPath = assignment => prefix + '/assignments/' + assignment.id;

const requirements = [{skillId: 1, minimumLevel: 4}, {skillId: 2, minimumLevel: 3}];
const projectInput = (code, name, published = true) => ({
  code: code + '-' + tag, name, description: 'Dự án QA dùng để kiểm tra nhu cầu, mức phù hợp và lịch sử phân công.',
  ...range, departmentId: department.id, published
});
const create = (code, name, published) => expect(201, list, hr.token, 'POST', projectInput(code, name, published));
const transition = (project, status, actualEnd = null) =>
  expect(200, pathFor(project.id) + '/status', hr.token, 'PUT', {status, version: project.version, actualEnd});
const roleInput = (name, seats, skills = requirements, dates = range) => ({
  name, description: 'Phối hợp phát triển và nghiệm thu tính năng nội bộ.', seats, ...dates, recruiting: true, requirements: skills
});
const role = async (project, name, seats, skills, dates) =>
  (await expect(201, pathFor(project.id) + '/roles', hr.token, 'POST', roleInput(name, seats, skills, dates))).role;
const allocation = (percent, reason = '', dates = range) => ({...dates, allocation: percent, reason});

await expect(401, list);
await expect(403, list, admin);
await expect(403, prefix + '/dashboard', manager.token);
await expect(400, list + '?size=51', hr.token);
await expect(400, list + '?page=-1', hr.token);
const atlas = await create('ATLAS', 'Atlas · Cổng dịch vụ nội bộ ' + tag);
await expect(409, list, hr.token, 'POST', projectInput('ATLAS', 'Trùng'));
await expect(404, pathFor(atlas.id), alpha.token);
await expect(409, pathFor(atlas.id) + '/status', hr.token, 'PUT', {status: 'COMPLETED', version: 0, actualEnd: today});
await expect(400, pathFor(atlas.id) + '/roles', hr.token, 'POST',
  roleInput('Không hợp lệ', 1, [requirements[0], requirements[0]]));
await expect(400, pathFor(atlas.id) + '/roles', hr.token, 'POST', roleInput('Cấp không hợp lệ', 1, [{skillId: 1, minimumLevel: 6}]));
await expect(400, pathFor(atlas.id) + '/roles', hr.token, 'POST', roleInput('Thiếu danh sách', 1, null));

const positionData = {name: 'QA Backend ' + tag, active: true, skills: [{skillId: 1, level: 4}, {skillId: 2, level: 3}]};
const position = (await expect(201, '/positions', hr.token, 'POST', positionData)).position;
const templated = await expect(201, pathFor(atlas.id) + '/roles', hr.token, 'POST',
  {...roleInput('Backend Developer', 3, []), templatePositionId: position.id});
const backend = templated.role;
await expect(200, '/positions/' + position.id, hr.token, 'PUT', {...positionData, skills: [{skillId: 1, level: 2}]});
for (const employee of [alpha, bravo]) {
  await expect(200, '/employee-positions/' + employee.id, hr.token, 'PUT', {positionId: position.id});
}
const details = await expect(200, pathFor(atlas.id), hr.token);
assert.deepEqual(details.roles[0].requirements.map(({skillId, minimumLevel}) => ({skillId, minimumLevel})), requirements);
const quality = await role(atlas, 'QA Engineer', 1, []);
const opened = await transition(atlas, 'OPEN');
assert.ok((await expect(200, list + '?search=' + tag, alpha.token)).items.some(row => row.id === atlas.id));
assert.equal((await expect(200, rolePath(quality) + '/my-match', alpha.token)).score, null);
assert.equal((await expect(200, rolePath(backend) + '/my-match', bravo.token)).score, 50);
await expect(403, rolePath(backend) + '/my-match', hr.token);
await expect(403, candidatePath(backend), alpha.token);
await expect(403, candidatePath(backend), admin);

const ranking = (await expect(200, candidatePath(backend) + '?name=' + tag, hr.token)).items
  .filter(item => [alpha, bravo, charlie, delta].some(employee => employee.id === item.employee.employeeId));
assert.deepEqual(ranking.map(item => item.employee.employeeId),
  [alpha.id, ...[bravo.id, delta.id].sort((a, b) => a - b), charlie.id]);
assert.deepEqual(ranking.map(item => item.match.score), [100, 50, 50, 0]);
assert.equal(ranking.find(row => row.employee.employeeId === bravo.id).match.skills[1].officialLevel, null);
const one = await expect(200, candidatePath(backend) + '?size=1', hr.token);
assert.equal(one.items.length, 1);
assert.ok(one.total >= 4);

const shortlist = rolePath(backend) + '/shortlist/' + alpha.id;
await expect(204, shortlist, hr.token, 'PUT');
await expect(204, shortlist, hr.token, 'PUT');
assert.equal((await expect(200, candidatePath(backend) + '?shortlisted=true', hr.token)).total, 1);
await expect(204, shortlist, hr.token, 'DELETE');
await expect(204, shortlist, hr.token, 'DELETE');
await expect(204, shortlist, hr.token, 'PUT');
await expect(204, proposedPath(backend, bravo), manager.token, 'PUT');
await expect(204, proposedPath(backend, bravo), manager.token, 'PUT');
await expect(403, assignPath(backend, bravo), manager.token, 'POST', allocation(20, 'QA'));
await expect(409, assignPath(backend, bravo), hr.token, 'POST', allocation(20));
const partial = await expect(201, assignPath(backend, bravo), hr.token, 'POST', allocation(20, 'Đã xác nhận kinh nghiệm phù hợp.'));
await expect(409, assignPath(backend, bravo), hr.token, 'POST', allocation(20, 'QA'));
await expect(409, pathFor(atlas.id) + '/roles/' + backend.id, hr.token, 'PUT',
  {...roleInput('Backend Developer', 3, [requirements[0]]), version: backend.version});
const impact = await expect(200, pathFor(atlas.id) + '/roles/' + backend.id, hr.token, 'PUT',
  {...roleInput('Backend Developer', 3, requirements.map(row => ({...row, minimumLevel: 4}))),
    version: backend.version, acknowledgeImpact: true});
assert.equal(impact.assignmentsBelowRequirements, 1);

const ahead = await transition(await create('HELIO', 'Helio · Đồng bộ hệ thống ' + tag), 'OPEN');
const helios = await role(ahead, 'Kỹ sư tích hợp', 1, []);
const alphaAssignment = await expect(201, assignPath(helios, alpha), hr.token, 'POST', allocation(75));
await expect(409, assignPath(backend, alpha), hr.token, 'POST', allocation(26));
await expect(201, assignPath(backend, alpha), hr.token, 'POST', allocation(25));
await expect(409, proposedPath(backend, alpha), manager.token, 'PUT');

const night = await transition(await create('ORBIT', 'Orbit · Tổng hợp dữ liệu ' + tag), 'OPEN');
const later = await role(night, 'Điều phối dữ liệu', 1, [], {startsOn: offset(1), endsOn: offset(30)});
const earlier = await role(night, 'Kiểm tra dữ liệu', 1, [], {startsOn: offset(-14), endsOn: today});
await expect(201, assignPath(earlier, delta), hr.token, 'POST', allocation(100, '', {startsOn: offset(-12), endsOn: today}));
await expect(201, assignPath(later, delta), hr.token, 'POST', allocation(100, '', {startsOn: offset(1), endsOn: offset(20)}));

const sameSeat = await Promise.all([
  send(assignPath(quality, charlie), hr.token, 'POST', allocation(50)),
  send(assignPath(quality, delta), hr2.token, 'POST', allocation(50))
]);
// Delta has a separate workload conflict. Use a distinct role and two available accounts to isolate the last-seat race.
assert.deepEqual(sameSeat.map(result => result.status).sort(), [201, 409]);
const lastSeatRole = await role(night, 'Suất cuối', 1, []);
const last = await Promise.all([
  send(assignPath(lastSeatRole, charlie), hr.token, 'POST', allocation(10)),
  send(assignPath(lastSeatRole, bravo), hr2.token, 'POST', allocation(10))
]);
assert.deepEqual(last.map(result => result.status).sort(), [201, 409]);
const raceA = await role(ahead, 'Đồng thời A', 2, []);
const raceB = await role(night, 'Đồng thời B', 2, []);
const reserved = await Promise.all([
  send(assignPath(raceA, bravo), hr.token, 'POST', allocation(70)),
  send(assignPath(raceB, bravo), hr2.token, 'POST', allocation(70))
]);
assert.deepEqual(reserved.map(result => result.status).sort(), [201, 409]);
const edits = await Promise.all([
  send(assignmentPath(alphaAssignment), hr.token, 'PUT', {...allocation(70), version: alphaAssignment.version}),
  send(assignmentPath(alphaAssignment), hr2.token, 'PUT', {...allocation(71), version: alphaAssignment.version})
]);
assert.deepEqual(edits.map(result => result.status).sort(), [200, 409]);

const close = await transition(await create('CLOSE', 'QA đóng đồng thời ' + tag, false), 'OPEN');
const closeRole = await role(close, 'Đóng dự án', 2, []);
const closeRace = await Promise.all([
  send(assignPath(closeRole, charlie), hr2.token, 'POST', allocation(10)),
  send(pathFor(close.id) + '/status', hr.token, 'PUT', {status: 'CANCELLED', version: close.version})
]);
assert.ok([201, 409].includes(closeRace[0].status), JSON.stringify(closeRace));
assert.equal(closeRace[1].status, 200);
const closed = await expect(200, pathFor(close.id) + '/assignments', hr.token);
assert.ok(closed.items.every(row => row.status === 'CANCELLED'));
await expect(404, pathFor(close.id), manager.token);

const proposalRace = await Promise.all([
  send(proposedPath(backend, charlie), manager.token, 'PUT'),
  changeManager(charlie, other)
]);
assert.ok([204, 404].includes(proposalRace[0].status), JSON.stringify(proposalRace));
await expect(404, proposedPath(backend, charlie), manager.token, 'PUT');
assert.ok(!(await expect(200, candidatePath(backend), manager.token)).items
  .some(row => row.employee.employeeId === charlie.id));
assert.ok(!(await expect(200, prefix + '/assignments', manager.token)).items.some(row => row.employeeId === charlie.id));
assert.ok((await expect(200, prefix + '/assignments', other.token)).items.some(row => row.employeeId === charlie.id));

const lockingRole = await role(night, 'Kiểm tra trạng thái Employee', 2, []);
const accountRace = await Promise.all([
  send(assignPath(lockingRole, charlie), hr.token, 'POST', allocation(10)),
  send('/users/' + charlie.id + '/status', admin, 'PUT', {active: false})
]);
assert.ok([201, 409].includes(accountRace[0].status), JSON.stringify(accountRace));
assert.equal(accountRace[1].status, 200);
await expect(409, assignPath(lockingRole, charlie), hr.token, 'POST', allocation(10));
await expect(401, prefix + '/me', charlie.token);
await expect(200, '/users/' + charlie.id + '/status', admin, 'PUT', {active: true});

const myAssignments = await expect(200, prefix + '/me?employeeId=' + alpha.id, bravo.token);
assert.ok(myAssignments.items.length > 0 && myAssignments.items.every(row => row.employeeId === bravo.id));
await expect(403, pathFor(atlas.id) + '/history', manager.token);
await expect(403, pathFor(atlas.id) + '/assignments', bravo.token);
const myProject = {name: 'Dự án tự khai QA', projectRole: 'Developer', startedOn: offset(-10), endedOn: null,
  description: 'Lịch sử do cá nhân kê khai', status: 'ONGOING', skillIds: [1]};
await expect(201, '/my/projects', bravo.token, 'POST', myProject);
const statusDecision = {status: 'COMPLETED', version: partial.version, actualStart: offset(-12), actualEnd: offset(-2)};
assert.equal((await expect(200, assignmentPath(partial) + '/status', hr.token, 'PUT', statusDecision)).actualStart,
  statusDecision.actualStart);
assert.equal((await expect(200, assignmentPath(partial) + '/status', hr.token, 'PUT', statusDecision)).actualStart,
  statusDecision.actualStart);
const history = await expect(200, '/my/projects', bravo.token);
const officialProject = history.find(row => row.source === 'STAFFING');
assert.equal(history.filter(row => row.source === 'STAFFING').length, 1);
assert.equal(officialProject.startedOn, offset(-12));
assert.equal(officialProject.endedOn, offset(-2));
assert.ok(history.some(row => row.source === 'SELF_REPORTED' && row.name === myProject.name));
await expect(400, '/my/projects/' + officialProject.id, bravo.token, 'PUT', {...myProject, version: 0});
const events = await expect(200, pathFor(atlas.id) + '/history', hr.token);
assert.equal(events.items.filter(row => row.assignmentId === partial.id && row.action === 'COMPLETED').length, 1);

const beacon = await transition(await create('BEACON', 'Beacon · Nâng cấp vận hành ' + tag), 'OPEN');
const beaconRole = await role(beacon, 'Điều phối vận hành', 1, []);
const startsBefore = {startsOn: offset(-12), endsOn: offset(-8)};
const past = await expect(201, assignPath(beaconRole, bravo), hr.token, 'POST', allocation(5, '', startsBefore));
const running = await transition(beacon, 'IN_PROGRESS');
const finished = await transition(running, 'COMPLETED', today);
assert.equal(finished.status, 'COMPLETED');
await transition(running, 'COMPLETED', today);
assert.equal((await expect(200, '/my/projects', bravo.token)).filter(row => row.id === -past.id).length, 1);
assert.equal((await expect(200, pathFor(opened.id), hr.token)).project.status, 'OPEN');
await transition(ahead, 'IN_PROGRESS');

const hrDashboard = await expect(200, prefix + '/dashboard', hr.token);
const adminDashboard = await expect(200, prefix + '/dashboard', admin);
assert.ok(hrDashboard.seats >= hrDashboard.filled && hrDashboard.open > 0);
assert.equal(hrDashboard.seats - hrDashboard.filled, hrDashboard.remaining);
assert.ok(hrDashboard.highAllocation.some(row => row.count >= 95));
assert.deepEqual(adminDashboard.highAllocation, []);
assert.equal(adminDashboard.fulfillment, hrDashboard.fulfillment);
await expect(200, '/skill-matrix?skillIds=1,2', hr.token);
await expect(200, '/people-search', manager.token);
await expect(200, '/positions/' + position.id + '/gap', bravo.token);
await expect(200, '/roadmaps', bravo.token);
await expect(200, '/positions/recommendations', alpha.token);

const sample = [];
for (let index = 0; index < 8; index++) {
  const start = performance.now();
  await expect(200, candidatePath(backend), hr.token);
  sample.push(Math.round(performance.now() - start));
}
sample.sort((a, b) => a - b);
if (process.env.SKILLPATH_QA_FIXTURE_FILE) {
  await writeFile(process.env.SKILLPATH_QA_FIXTURE_FILE, JSON.stringify({
    tag, project: atlas.id, role: backend.id, hr: hr.username, manager: manager.username,
    employee: alpha.username, historyEmployee: bravo.username
  }));
}
console.log('PASS staffing lifecycle, snapshots, ranking, workload, RBAC, scope, races, history, dashboard and regression APIs');
console.log('Candidate API sequential sample milliseconds:', sample);
