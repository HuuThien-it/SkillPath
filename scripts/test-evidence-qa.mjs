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
const request = requests.find(row => row.skillId === 1);
assert.ok(request);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');

function upload(status, token, data = png, name = 'certificate.png', skill = 1) {
  const body = new FormData();
  body.set('title', 'QA Java certificate');
  body.set('skillId', String(skill));
  body.set('requestId', String(request.id));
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
console.log('PASS evidence upload, size/type validation, role and scope, mismatched link, attachment and failure leaving no data');
