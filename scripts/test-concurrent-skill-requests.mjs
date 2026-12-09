import assert from 'node:assert/strict';

const url = new URL(process.env.SKILLPATH_QA_URL ?? 'http://127.0.0.1:38081');
assert.equal(url.protocol, 'http:');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
const username = process.env.SKILLPATH_QA_USERNAME;
const password = process.env.SKILLPATH_QA_PASSWORD;
const skillCode = process.env.SKILLPATH_QA_SKILL_CODE;
assert.ok(username && password && skillCode, 'Set the QA username, password and skill code');

const api = new URL('/api/', url);
const login = await fetch(new URL('auth/login', api), {
  method: 'POST',
  headers: {'content-type': 'application/json'},
  body: JSON.stringify({username, password})
});
assert.equal(login.status, 200);
const {token, user} = await login.json();
assert.equal(user.role, 'EMPLOYEE');
const headers = {'content-type': 'application/json', authorization: 'Bearer ' + token};

const skillsResponse = await fetch(new URL('skills', api), {headers});
assert.equal(skillsResponse.status, 200);
const skills = await skillsResponse.json();
const skill = skills.find(item => item.code === skillCode);
assert.ok(skill, 'Use an active skill from the QA catalog');

const requestsUrl = new URL('my/skill-requests', api);
async function history() {
  const response = await fetch(requestsUrl, {headers});
  assert.equal(response.status, 200);
  const requests = await response.json();
  return requests.filter(request => request.skillCode === skillCode);
}

const previousRequests = await history();
assert.ok(previousRequests.every(request =>
  !['PENDING_MANAGER', 'APPROVED_MANAGER'].includes(request.status)),
  'Choose a skill without an open request for this employee');

const attempts = await Promise.all(Array.from({length: 12}, async () => {
  const response = await fetch(requestsUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify({skillId: skill.id, selfLevel: 3})
  });
  await response.arrayBuffer();
  return response.status;
}));
assert.deepEqual(attempts.sort(), [201, ...Array(11).fill(409)]);
assert.equal((await history()).length, previousRequests.length + 1);
console.log('PASS: one request persisted, eleven duplicates rejected');
