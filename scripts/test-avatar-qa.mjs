import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const origin = new URL(process.env.SKILLPATH_AVATAR_QA_API ?? 'http://127.0.0.1:18116/api/');
assert.equal(origin.hostname, '127.0.0.1');
assert.equal(origin.port, '18116', 'Use the isolated Enterprise QA API port.');
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Set the QA password for the local API and synthetic fixtures.');
const fixturePath = process.env.SKILLPATH_AVATAR_QA_RESULT ?? 'backend/target/v331-qa/avatar-results.json';
const checks = [];

function png(width, height, rgb = [99, 58, 187], headerOnly = false) {
  function chunk(type, data) {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    const crc = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const signature = Buffer.from('89504e470d0a1a0a', 'hex');
  if (headerOnly) return Buffer.concat([signature, chunk('IHDR', header)]);
  const row = Buffer.alloc(1 + width * 3);
  for (let pixel = 0; pixel < width; pixel++) row.set(rgb, 1 + pixel * 3);
  const scanlines = Buffer.concat(Array.from({length: height}, () => row));
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(scanlines)), chunk('IEND', Buffer.alloc(0))]);
}

async function request(path, { token, method = 'GET', body, status = 200 } = {}) {
  const headers = token ? {Authorization: 'Bearer ' + token} : {};
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(new URL(path, origin), {method, headers, body, signal: AbortSignal.timeout(15000)});
  assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status);
  return response;
}

async function login(username) {
  return (await request('auth/login', {method: 'POST', body: {username, password}})).json();
}

async function info(token, ids, status = 200) {
  return (await request('profile/avatar-thumbnails', {token, status, method: 'POST', body: {ids}})).json();
}

function upload(token, bytes, status = 204, options = {}) {
  const body = new FormData();
  body.append('file', new Blob([bytes], {type: options.type ?? 'image/png'}), options.name ?? 'photo.png');
  return request('profile/me/avatar' + (options.query ?? ''), {method: 'PUT', token, body, status});
}

async function own(token) {
  const response = await request('profile/me/avatar', {token});
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const image = Buffer.from(await response.arrayBuffer());
  assert.equal(image.subarray(0, 2).toString('hex'), 'ffd8');
  assert.ok(image.length <= 256 * 1024);
  return createHash('sha256').update(image).digest('hex');
}

function pass(name) { checks.push({check: name, result: 'PASS'}); }

if (process.argv.includes('--persistence')) {
  const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
  const {token} = await login(fixture.username);
  assert.equal(await own(token), fixture.imageHash);
  fixture.checks.push({check: 'Bản JPEG còn nguyên sau restart API', result: 'PASS'});
  await writeFile(fixturePath, JSON.stringify(fixture, null, 2));
  console.log('PASS avatar persistence after API restart');
  process.exit(0);
}

assert.equal((await request('profile/me/avatar', {status: 401})).status, 401);
pass('Avatar endpoint từ chối phiên chưa xác thực');
const admin = await login('qa_admin');
const suffix = Date.now().toString(36);
async function create(role, label) {
  const username = 'av_' + label + '_' + suffix;
  await request('users', {token: admin.token, method: 'POST', status: 201,
    body: {username, password, role, fullName: 'Đặng QA ' + label}});
  return login(username);
}
const hr = await create('HR', 'hr');
const manager = await create('MANAGER', 'mgr');
const otherManager = await create('MANAGER', 'other_mgr');
const employee = await create('EMPLOYEE', 'emp');
const outsider = await create('EMPLOYEE', 'outsider');
const id = employee.user.id;
const otherId = outsider.user.id;
const link = (employeeId, managerId) => request('manager-assignments/' + employeeId, {
  token: admin.token, method: 'PUT', body: {managerId}
});
await link(id, manager.user.id);
await link(otherId, otherManager.user.id);
const image = png(96, 120);
const alternative = png(120, 96, [21, 121, 165]);
for (const actor of [admin, hr, manager, employee, outsider]) {
  await request('profile/me/avatar', {token: actor.token, status: 404});
  await upload(actor.token, image);
  await own(actor.token);
}
pass('Bốn vai trò tự lưu ảnh và đọc JPEG; trước upload trả fallback');
await upload(employee.token, Buffer.from('<svg/>'), 400);
await upload(employee.token, Buffer.from('89504e470d0a1a0a', 'hex'), 400);
await upload(employee.token, png(4000, 4000, undefined, true), 400);
await upload(employee.token, Buffer.alloc(5 * 1024 * 1024 + 1), 413);
await info(employee.token, Array.from({length: 25}, () => id), 400);
pass('Từ chối giả MIME, tệp hỏng, giới hạn pixel, hơn 5 MiB và batch >24 ID');

const outsiderHash = await own(outsider.token);
const before = await own(employee.token);
await upload(employee.token, alternative, 204, {type: 'application/octet-stream', name: 'photo.bin', query: '?userId=' + otherId});
assert.notEqual(await own(employee.token), before);
assert.equal(await own(outsider.token), outsiderHash);
assert.deepEqual((await info(employee.token, [id, otherId])).map(row => row.id), [id]);
assert.deepEqual((await info(manager.token, [id, otherId])).map(row => row.id), [id]);
assert.deepEqual((await info(hr.token, [id, otherId])).map(row => row.id).sort(), [id, otherId].sort());
assert.equal((await info(admin.token, [id, hr.user.id, otherId])).length, 3);
assert.deepEqual(await info(hr.token, [admin.user.id]), []);
const thumbnails = await info(hr.token, [id, id]);
assert.equal(thumbnails.length, 1);
assert.ok(Buffer.from(thumbnails[0].image, 'base64').length <= 16384);
pass('Ownership, HR/Manager/Employee scope và batch JPEG thumbnail');

await link(id, otherManager.user.id);
assert.deepEqual(await info(manager.token, [id]), []);
assert.deepEqual((await info(otherManager.token, [id])).map(row => row.id), [id]);
const directory = await (await request('manager/employees?q=' + employee.user.username, {token: manager.token})).json();
assert.equal(directory.total, 0);
const results = await (await request('manager/employees?q=dang&size=1', {token: otherManager.token})).json();
assert.equal(results.total, 2);
assert.equal(results.items.length, 1);
assert.ok(results.items[0].username);
assert.equal((await (await request('hr/employees?q=%25_', {token: hr.token})).json()).total, 0);
pass('Manager mất scope tức thì và Directory lọc trước COUNT/phân trang');

const alternateHash = await own(employee.token);
await upload(employee.token, image);
const originalHash = await own(employee.token);
await Promise.all([upload(employee.token, image), upload(employee.token, alternative)]);
const imageHash = await own(employee.token);
assert.ok([alternateHash, originalHash].includes(imageHash));
await request('profile/me/avatar', {token: outsider.token, method: 'DELETE', status: 204});
await request('profile/me/avatar', {token: outsider.token, method: 'DELETE', status: 204});
await request('profile/me/avatar', {token: outsider.token, status: 404});
assert.deepEqual(await info(hr.token, [otherId]), []);
pass('Thay ảnh đồng thời, xóa lặp an toàn và fallback');

await mkdir(dirname(fixturePath), {recursive: true});
await writeFile(fixturePath, JSON.stringify({username: employee.user.username, imageHash, checks}, null, 2));
for (const check of checks) console.log(check.result + ' ' + check.check);
