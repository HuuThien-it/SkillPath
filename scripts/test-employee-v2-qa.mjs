import assert from 'node:assert/strict';

// Use a fresh SkillPath QA instance and its dedicated database at this test port.
const base = 'http://127.0.0.1:39127/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Set the bootstrap password of the dedicated QA instance');

function call(path, token, method = 'GET', body) {
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  return fetch(base + path, {method, headers, body});
}

async function expect(status, path, ...args) {
  const response = await call(path, ...args);
  const isJson = response.headers.get('content-type')?.includes('json');
  const contents = isJson ? await response.json() : await response.arrayBuffer();
  assert.equal(response.status, status, path + (isJson ? ' ' + JSON.stringify(contents) : ''));
  return contents;
}

const login = async username => (await expect(200, '/auth/login', null, 'POST', {username, password})).token;
const admin = await login('qa_admin');
async function account(username, role) {
  const user = await expect(201, '/users', admin, 'POST', {username, fullName: username, password, role});
  return {...user, token: await login(username)};
}

const employee = await account('qa_employee', 'EMPLOYEE');
const peer = await account('qa_peer', 'EMPLOYEE');
const manager = await account('qa_manager', 'MANAGER');
const otherManager = await account('qa_outside', 'MANAGER');
const hr = await account('qa_hr', 'HR');
await expect(200, '/manager-assignments/' + employee.id, admin, 'PUT', {managerId: manager.id});

for (const path of ['/my/projects', '/my/dashboard', '/my/employment', '/positions/recommendations']) {
  await expect(401, path);
  await expect(403, path, manager.token);
  await expect(403, path, hr.token);
}
const initial = await expect(200, '/my/dashboard', employee.token);
assert.deepEqual(initial.skills, []);
assert.equal(initial.evidenceCount, 0);
assert.equal(initial.employee.manager, 'qa_manager');

const projects = '/my/projects';
const project = {name: 'Azure portal QA', projectRole: 'Developer', startedOn: '2025-01-01', endedOn: '2025-03-01',
  description: 'Built and maintained the application', technologies: 'Angular and Java', status: 'COMPLETED',
  outcome: 'Delivered the initial release', skillIds: [1, 2]};
await expect(400, projects, employee.token, 'POST', {...project, endedOn: '2024-01-01'});
await expect(400, projects, employee.token, 'POST', {...project, skillIds: [1, 1]});
await expect(400, projects, employee.token, 'POST', {...project, skillIds: [999999]});
await expect(201, projects, employee.token, 'POST', project);
const [saved] = await expect(200, projects, employee.token);
assert.equal(saved.name, project.name);
assert.deepEqual(saved.skills.map(skill => skill.id).sort(), [1, 2]);
const projectUrl = projects + '/' + saved.id;
assert.deepEqual(await expect(200, projects, peer.token), []);
await expect(404, projectUrl, peer.token, 'PUT', {...project, version: 0});
await expect(404, projectUrl + '?version=0', peer.token, 'DELETE');
const results = await Promise.all(['Angular QA', 'Java QA'].map(technologies =>
  call(projectUrl, employee.token, 'PUT', {...project, technologies, version: 0})));
assert.deepEqual(results.map(result => result.status).sort(), [204, 409]);
await expect(409, projectUrl + '?version=0', employee.token, 'DELETE');
const hrProfile = '/hr/employees/' + employee.id;
const managerProfile = '/manager/employees/' + employee.id;
assert.equal((await expect(200, hrProfile, hr.token)).projects[0].version, 1);
assert.equal((await expect(200, managerProfile, manager.token)).projects[0].id, saved.id);
await expect(404, managerProfile, otherManager.token);
assert.equal((await expect(200, '/hr/employees?project=Azure', hr.token)).total, 1);
assert.equal((await expect(200, '/hr/employees?project=missing', hr.token)).total, 0);
await expect(204, projectUrl + '?version=1', employee.token, 'DELETE');
assert.deepEqual((await expect(200, hrProfile, hr.token)).projects, []);
await expect(201, projects, employee.token, 'POST', project);
assert.deepEqual((await expect(200, '/my/dashboard', employee.token)).skills, []);
console.log('PASS project CRUD, validation, HR filtering, assignment scope, ownership, version conflicts');

async function position(name, requirements, active = true) {
  const {position} = await expect(201, '/positions', hr.token, 'POST', {
    name, active, skills: requirements.map(([skillId, level]) => ({skillId, level}))
  });
  return position;
}
const matching = await position('QA Developer', [[1, 3]]);
const unmet = await position('QA Growth', [[1, 3], [2, 4]]);
const empty = await position('QA Empty', []);
const inactive = await position('QA Retired', [[1, 3]], false);
await expect(200, '/employee-positions/' + employee.id, hr.token, 'PUT', {positionId: matching.id});
await expect(409, '/positions/' + empty.id + '/gap', employee.token);
assert.deepEqual(await expect(200, '/positions/recommendations', employee.token), []);

const proposal = await expect(201, '/my/skill-requests', employee.token, 'POST', {skillId: 1, selfLevel: 5});
await expect(409, '/my/skill-requests', employee.token, 'POST', {skillId: 1, selfLevel: 4});
assert.equal((await expect(200, '/my/dashboard', employee.token)).pendingManager, 1);
assert.deepEqual(await expect(200, '/positions/recommendations', employee.token), []);

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1bUAAAAASUVORK5CYII=', 'base64');
function evidence(blob = new Blob([png], {type: 'image/png'}), requestId) {
  const form = new FormData();
  form.set('skillId', '1');
  form.set('title', 'QA Java certificate');
  form.set('file', blob, 'qa.png');
  if (requestId) form.set('requestId', String(requestId));
  return form;
}
await expect(415, '/evidence', employee.token, 'POST', evidence(new Blob(['invalid'])));
await expect(413, '/evidence', employee.token, 'POST', evidence(new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)])));
await expect(201, '/evidence', employee.token, 'POST', evidence());
const [file] = await expect(200, '/evidence', employee.token);
const fileUrl = '/evidence/' + file.id;
const link = fileUrl + '/request?requestId=' + proposal.id;
await expect(404, fileUrl + '/file', peer.token);
await expect(404, link, peer.token, 'PUT');
await expect(204, link, employee.token, 'PUT');
await expect(409, link, employee.token, 'PUT');
assert.equal((await expect(200, fileUrl + '/file', employee.token)).byteLength, png.length);

const approval = '/approvals/' + proposal.id;
await expect(200, approval + '/manager-review', manager.token, 'POST',
  {approve: true, evaluatedLevel: 3, comment: 'QA manager verified'});
await expect(409, '/evidence', employee.token, 'POST', evidence(undefined, proposal.id));
const during = await expect(200, '/my/dashboard', employee.token);
assert.equal(during.pendingHr, 1);
assert.deepEqual(during.skills, []);
assert.deepEqual(await expect(200, '/positions/recommendations', employee.token), []);
await expect(200, approval + '/hr-review', hr.token, 'POST', {confirm: true, comment: 'QA HR verified'});
const [history] = await expect(200, '/my/skill-requests', employee.token);
assert.equal(history.selfLevel, 5);
assert.equal(history.managerLevel, 3);
assert.equal(history.confirmedLevel, 3);
assert.equal(history.managerDecision, 'APPROVED');
assert.equal(history.hrDecision, 'CONFIRMED');

const rejected = await expect(201, '/my/skill-requests', employee.token, 'POST', {skillId: 2, selfLevel: 4});
await expect(200, '/approvals/' + rejected.id + '/manager-review', manager.token, 'POST',
  {approve: false, comment: 'QA requires additional evidence'});
assert.equal((await expect(200, '/my/dashboard', employee.token)).rejected[0].managerComment,
  'QA requires additional evidence');

const recommendations = await expect(200, '/positions/recommendations', employee.token);
assert.deepEqual(recommendations.map(item => item.position.id), [matching.id]);
assert.equal(recommendations[0].coveragePercent, 100);
assert.ok(![empty.id, inactive.id, unmet.id].some(id => recommendations.some(item => item.position.id === id)));
const gap = '/positions/' + unmet.id + '/gap';
assert.equal((await expect(200, gap, employee.token)).coveragePercent, 50);
await expect(201, '/courses', hr.token, 'POST',
  {skillId: 2, targetLevel: 4, title: 'QA Spring course', resourceUrl: 'https://example.com/course', active: true});
await expect(201, '/courses', hr.token, 'POST',
  {skillId: 2, targetLevel: 4, title: 'QA retired course', active: false});
assert.deepEqual((await expect(200, gap + '/courses', employee.token)).map(course => course.title), ['QA Spring course']);
const roadmap = await expect(200, '/roadmaps', employee.token, 'POST', {positionId: unmet.id});
const step = roadmap.steps[0];
const roadmapUrl = '/roadmaps/' + roadmap.target.id;
assert.equal(step.skillId, 2);
const progressUrl = roadmapUrl + '/steps/' + step.id;
const updates = await Promise.all([40, 70].map(progress =>
  call(progressUrl, employee.token, 'PUT', {progress, version: step.version})));
assert.deepEqual(updates.map(result => result.status).sort(), [200, 409]);
assert.equal((await expect(200, roadmapUrl, employee.token)).history.length, 1);
await expect(404, roadmapUrl, peer.token);
const after = await expect(200, '/my/dashboard', employee.token);
assert.equal(after.skills.length, 1);
assert.equal(after.evidenceCount, 1);
assert.equal(after.currentGap.coveragePercent, 100);
assert.equal(after.development[0].gap.outstanding, 1);
assert.ok([40, 70].includes(after.development[0].progress));
console.log('PASS dashboard, evidence, approval regression, recommendations, course suggestions, roadmap versions');
