import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {setTimeout as sleep} from 'node:timers/promises';
import {writeFile} from 'node:fs/promises';

const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Use the dedicated QA backend and provide its QA admin password');
const origin = process.env.SKILLPATH_WORK_QA_ORIGIN ?? 'http://127.0.0.1:18090';
assert.equal(new URL(origin).hostname, '127.0.0.1');
assert.notEqual(new URL(origin).port, '8080');
const port = Number(process.env.SKILLPATH_QA_SMTP_PORT ?? '11025');
const suffix = Date.now().toString(36);
const allowedCaptureAddress = process.env.SKILLPATH_QA_ALLOWED_CAPTURE_ADDRESS ?? 'allowed-workflow@skillpath.qa';
const captured = [];
const smtp = createServer(socket => {
  let pending = '';
  let body = null;
  let recipients = [];
  socket.setEncoding('utf8');
  socket.write('220 SkillPath QA\r\n');
  socket.on('error', () => socket.destroy());
  socket.on('data', chunk => {
    pending += chunk;
    let end;
    while ((end = pending.indexOf('\r\n')) >= 0) {
      const line = pending.slice(0, end);
      pending = pending.slice(end + 2);
      if (body !== null) {
        if (line !== '.') { body.push(line.startsWith('..') ? line.slice(1) : line); continue; }
        captured.push({recipients, raw: body.join('\r\n')});
        body = null;
        recipients = [];
        socket.write('250 Captured\r\n');
      } else if (/^RCPT TO:/i.test(line)) {
        recipients.push(line);
        socket.write('250 OK\r\n');
      } else if (line === 'DATA') {
        body = [];
        socket.write('354 End with dot\r\n');
      } else if (line === 'QUIT') {
        socket.end('221 Closing\r\n');
      } else {
        socket.write('250 OK\r\n');
      }
    }
  });
});

async function send(path, token, method = 'GET', body) {
  const headers = {};
  if (token) headers.authorization = 'Bearer ' + token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(origin + '/api' + path, {method, headers,
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000)});
  const raw = await response.text();
  return {status: response.status, data: raw ? JSON.parse(raw) : null};
}
async function expect(status, path, ...args) {
  const result = await send(path, ...args);
  assert.equal(result.status, status, path + ' ' + JSON.stringify(result.data));
  return result.data;
}
async function eventually(query, timeout = 30000) {
  const start = performance.now();
  while (performance.now() - start < timeout) {
    const finding = await query();
    if (finding) return finding;
    await sleep(250);
  }
  assert.fail('Timed out waiting for RabbitMQ or SMTP delivery');
}
const login = async username => (await expect(200, '/auth/login', null, 'POST', {username, password})).token;

await new Promise((resolve, reject) => {
  smtp.on('error', reject);
  smtp.listen(port, '127.0.0.1', resolve);
});
try {
  const adminUsername = process.env.SKILLPATH_QA_ADMIN_USERNAME ?? 'qa_v321_admin';
  const admin = await login(adminUsername);
  const create = async (role, key, fullName) => {
    const username = 'wqa_' + key + '_' + suffix;
    const account = await expect(201, '/users', admin, 'POST', {username, fullName, role, password});
    return {...account, username, token: await login(username)};
  };
  const hr = await create('HR', 'hr', 'Nhân sự QA');
  const secondHr = await create('HR', 'hrb', 'Điều phối QA');
  const manager = await create('MANAGER', 'mgr', 'Quản lý QA');
  const outsider = await create('MANAGER', 'out', 'Quản lý ngoài phạm vi');
  const employee = await create('EMPLOYEE', 'emp', 'Nguyễn Thị Quyên <QA>');
  const email = allowedCaptureAddress;
  const excludedEmail = manager.username + '@skillpath.qa';
  await expect(200, '/profile/me', manager.token, 'PUT', {
    fullName: 'Quản lý QA', email: excludedEmail, currentPassword: password
  });
  await expect(200, '/profile/me', employee.token, 'PUT', {
    fullName: 'Nguyễn Thị Quyên <QA>', email, currentPassword: password
  });
  await expect(200, '/manager-assignments/' + employee.id, admin, 'PUT', {managerId: manager.id});

  const startsOn = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date());
  const endsOn = new Date(Date.parse(startsOn + 'T00:00:00Z') + 30 * 86400000).toISOString().slice(0, 10);
  const project = await expect(201, '/staffing/projects', hr.token, 'POST', {
    code: 'WORK-' + suffix, name: 'Dự án thông báo ' + suffix, published: true, startsOn, endsOn
  });
  const projectPath = '/staffing/projects/' + project.id;
  const {role} = await expect(201, projectPath + '/roles', hr.token, 'POST', {
    name: 'Kỹ sư tích hợp', startsOn, endsOn, seats: 2, recruiting: true, requirements: []
  });
  await expect(200, projectPath + '/status', hr.token, 'PUT', {status: 'OPEN', version: project.version});

  const propose = '/staffing/roles/' + role.id + '/proposals/' + employee.id;
  await expect(404, propose, outsider.token, 'PUT');
  await expect(204, propose, manager.token, 'PUT');
  await expect(204, propose, manager.token, 'PUT');
  const list = await expect(200, '/staffing/proposals?search=' + suffix, hr.token);
  assert.equal(list.total, 1);
  const proposal = list.items[0].proposal;
  assert.equal(proposal.status, 'PENDING');
  assert.equal((await expect(200, '/staffing/my-proposals', manager.token)).total, 1);
  assert.equal((await expect(200, '/staffing/my-proposals', outsider.token)).total, 0);
  await expect(404, '/staffing/proposals/' + proposal.id + '/history', outsider.token);
  const workBefore = await expect(200, '/work-center?area=STAFFING&state=ACTION', hr.token);
  assert.ok(workBefore.items.some(item => item.path.endsWith('proposalId=' + proposal.id)));

  const proposalNotice = await eventually(async () =>
    (await expect(200, '/notifications?kind=STAFF_PROPOSAL_CREATED', hr.token)).items.find(item => item.resourceId === proposal.id));
  assert.equal(proposalNotice.path, '/staffing/proposals?proposalId=' + proposal.id);
  const read = '/notifications/' + proposalNotice.id + '/read';
  await expect(404, read, outsider.token, 'PUT');
  await expect(204, read, hr.token, 'PUT');
  assert.ok((await expect(200, '/work-center?area=STAFFING&state=ACTION', hr.token)).items
    .some(item => item.path.endsWith('proposalId=' + proposal.id)), 'Reading a notification must leave workflow state unchanged');

  const decision = '/staffing/proposals/' + proposal.id + '/decision';
  const result = await expect(200, decision, hr.token, 'PUT', {status: 'UNDER_REVIEW', version: proposal.version});
  const input = {proposalVersion: result.version, assignment: {startsOn, endsOn, allocation: 40}};
  const started = performance.now();
  const attempts = await Promise.all([hr, secondHr].map(account =>
    send('/staffing/proposals/' + proposal.id + '/assignment', account.token, 'POST', input)));
  assert.deepEqual(attempts.map(attempt => attempt.status).sort(), [201, 409]);
  const decisionMs = Math.round(performance.now() - started);
  const assignment = attempts.find(attempt => attempt.status === 201).data;
  assert.equal((await expect(200, '/staffing/proposals?search=' + suffix, hr.token)).items[0].proposal.status, 'ASSIGNED');
  assert.ok(!(await expect(200, '/work-center?area=STAFFING&state=ACTION', hr.token)).items
    .some(item => item.path.endsWith('proposalId=' + proposal.id)));
  const assignmentNotice = await eventually(async () =>
    (await expect(200, '/notifications?kind=STAFF_ASSIGN_CREATED', employee.token)).items.find(item => item.resourceId === assignment.id));
  const inAppMs = Math.round(performance.now() - started);
  assert.equal(assignmentNotice.path, '/staffing/me?assignmentId=' + assignment.id);
  const message = await eventually(() => captured.find(item => item.recipients.some(address => address.includes(email))));
  const emailMs = Math.round(performance.now() - started);
  assert.match(message.raw, /Content-Type: text\/plain/i);
  assert.match(message.raw, /Content-Type: text\/html/i);
  const html = message.raw.replace(/=\r\n/g, '').split(/Content-Type: text\/html/i)[1];
  assert.match(html, /&lt;QA&gt;/);
  assert.ok(!html.includes('<QA>'));
  assert.equal(captured.filter(item => item.recipients.some(address => address.includes(email))).length, 1);
  for (const term of ['Q', 'Quyên', 'quyen', 'Nguyen', employee.username]) {
    const results = await expect(200, '/staffing/assignments?projectId=' + project.id + '&employee=' + encodeURIComponent(term), manager.token);
    assert.deepEqual(results.items.map(item => item.id), [assignment.id]);
  }
  const outside = await expect(200, '/staffing/assignments?projectId=' + project.id + '&employee=q', outsider.token);
  assert.equal(outside.total, 0);
  await expect(204, '/notifications/read-all', employee.token, 'PUT');
  assert.equal((await expect(200, '/notifications/unread-count', employee.token)).count, 0);
  await expect(200, '/work-center', manager.token);
  await expect(200, '/work-center', employee.token);
  await expect(200, '/work-center/messaging', admin);
  await expect(403, '/work-center/messaging', employee.token);

  await expect(200, '/manager-assignments/' + employee.id, admin, 'PUT', {managerId: outsider.id});
  const oldProposals = await expect(200, '/staffing/my-proposals', manager.token);
  assert.equal(oldProposals.total, 0);
  await expect(404, '/staffing/proposals/' + proposal.id + '/history', manager.token);
  assert.equal((await expect(200, '/notifications?kind=STAFF_PROPOSAL_RESULT', manager.token)).total, 0);
  assert.ok(captured.every(item => item.recipients.every(address => !address.includes(excludedEmail))));
  const department = await expect(201, '/departments', admin, 'POST', {
    code: 'WA_' + suffix, name: 'QA chu kỳ ' + suffix
  });
  for (const account of [employee, outsider]) {
    await expect(200, '/departments/members/' + account.id, admin, 'PUT', {departmentId: department.id});
  }
  const cycle = await expect(201, '/assessment-cycles', hr.token, 'POST', {
    name: 'Chu kỳ QA ' + suffix, startsOn, endsOn, departmentIds: [department.id]
  });
  const myCycles = await expect(200, '/assessment-cycles/mine?cycleId=' + cycle.id, employee.token);
  assert.deepEqual(myCycles.map(item => item.id), [cycle.id]);
  await expect(403, '/assessment-cycles/mine?cycleId=' + cycle.id, hr.token);
  const cycleNotice = await eventually(async () =>
    (await expect(200, '/notifications?kind=CYCLE_ASSIGNED', employee.token)).items.find(item => item.resourceId === cycle.id));
  assert.equal(cycleNotice.path, '/assessment-cycles/mine?cycleId=' + cycle.id);
  if (process.env.SKILLPATH_WORK_QA_FIXTURE) {
    await writeFile(process.env.SKILLPATH_WORK_QA_FIXTURE, JSON.stringify({
      admin: adminUsername, hr: hr.username, manager: outsider.username, employee: employee.username, project: project.id, excludedRecipient: manager.id, assignment: assignment.id
    }, null, 2));
  }
  if (process.env.SKILLPATH_WORK_QA_EMAIL) await writeFile(process.env.SKILLPATH_WORK_QA_EMAIL, message.raw);
  console.log(JSON.stringify({decisionMs, inAppMs, emailMs, assertions: 'PASS'}));
} finally {
  smtp.closeAllConnections?.();
  await new Promise(resolve => smtp.close(resolve));
}
