import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:38088/api';
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Run after test-roadmap-qa.mjs on the isolated QA instance');

async function call(status, path, token, options = {}) {
  const response = await fetch(base + path, {
    ...options,
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...options.headers }
  });
  assert.equal(response.status, status, path);
  return response;
}
async function login(username) {
  const response = await call(200, '/auth/login', null, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return (await response.json()).token;
}
const employee = await login('qa_employee');
const peer = await login('qa_peer');
const manager = await login('qa_manager_b');
const outsider = await login('qa_manager_a');
const hr = await login('qa_hr');
const requests = await (await call(200, '/my/skill-requests', employee)).json();
const confirmed = requests.find(row => row.skillId === 1 && row.status === 'CONFIRMED_HR');
assert.ok(confirmed, 'Roadmap QA must leave a Java request confirmed by HR');
const json = { 'Content-Type': 'application/json' };
const request = await (await call(201, '/my/skill-requests', employee, {
  method: 'POST', headers: json, body: JSON.stringify({ skillId: 1, selfLevel: 4 })
})).json();
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');

function upload(status, token, data = png, name = 'certificate.png', skill = 1, requestId = request.id) {
  const body = new FormData();
  body.set('title', 'QA Java certificate');
  body.set('skillId', String(skill));
  if (requestId !== null) body.set('requestId', String(requestId));
  body.set('file', new Blob([data]), name);
  return call(status, '/evidence', token, { method: 'POST', body });
}
await call(401, '/evidence');
await upload(403, hr);
await upload(415, employee, 'not an image');
await upload(413, employee, new Uint8Array(5 * 1024 * 1024 + 1));
await upload(404, employee, png, 'certificate.png', 2);
await upload(404, peer);
assert.deepEqual(await (await call(200, '/evidence', employee)).json(), []);
await upload(201, employee);
const [file] = await (await call(200, '/evidence', employee)).json();
assert.equal(file.skill_id, 1);
const filter = '/evidence?requestId=' + request.id;
assert.equal((await (await call(200, filter, manager)).json()).length, 1);
assert.equal((await (await call(200, filter, hr)).json()).length, 1);
assert.deepEqual(await (await call(200, filter, outsider)).json(), []);
const path = '/evidence/' + file.id + '/file';
await call(404, path, peer);
await call(404, path, outsider);
const download = await call(200, path, manager);
assert.match(download.headers.get('content-disposition'), /^attachment/);
assert.deepEqual(Buffer.from(await download.arrayBuffer()), png);
await upload(201, employee, png, 'standalone.png', 1, null);
const evidence = async () => (await call(200, '/evidence', employee)).json();
const standalone = (await evidence()).find(row => row.request_id === null);
assert.ok(standalone);
const link = (status, evidenceId, requestId, token = employee) =>
  call(status, '/evidence/' + evidenceId + '/request?requestId=' + requestId, token, { method: 'PUT' });

const before = await evidence();
await link(404, standalone.id, request.id, peer);
await upload(409, employee, png, 'certificate.png', 1, confirmed.id);
await link(409, standalone.id, confirmed.id);
assert.deepEqual(await evidence(), before);

await link(204, standalone.id, request.id);
assert.equal((await evidence()).find(row => row.id === standalone.id).request_id, request.id);
await call(200, '/approvals/' + request.id + '/manager-review', manager, {
  method: 'POST', headers: json, body: JSON.stringify({ approve: true, evaluatedLevel: 3 })
});
const awaitingHr = await evidence();
await upload(409, employee);
assert.deepEqual(await evidence(), awaitingHr);

await call(200, '/approvals/' + request.id + '/hr-review', hr, {
  method: 'POST', headers: json, body: JSON.stringify({ confirm: true, comment: 'QA verified' })
});
const finalized = await evidence();
await upload(409, employee);
assert.deepEqual(await evidence(), finalized);
console.log('PASS Evidence upload and link, validation, ownership, review state and unchanged evidence after rejection');
