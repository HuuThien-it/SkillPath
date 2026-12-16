const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildInsights} = require('../src/app/shared/smart-insights.ts');
const training = {assigned:2,inProgress:3,pendingCompletion:1,overdue:2};
const analytics = {asOf:'2026-12-17', departments:[{employees:5,requirements:10,met:6,fullyAllocated:2,unallocated:1},{employees:3,requirements:2,met:1,fullyAllocated:1,unallocated:2}]};
const facts = {unassigned:2,locked:3,pending:4,evidence:5,gap:6,roadmaps:0};
const byId = rows => Object.fromEntries(rows.map(row=>[row.id,row]));
test('unknown role and absent data do not create claims',()=>{
  assert.deepEqual(buildInsights(undefined,facts,training,analytics),[]);
  assert.deepEqual(buildInsights('UNKNOWN',facts,training,analytics),[]);
  assert.deepEqual(buildInsights('HR',null,null,null),[]);
});
test('Admin onboarding and locked account are distinct',()=>{
  const r=byId(buildInsights('ADMIN',facts,null,null));
  assert.match(r.unassigned.title,/^2 /); assert.equal(r.unassigned.tone,'action');
  assert.equal(r.locked.tone,'info'); assert.equal(r.review,undefined);
});
test('HR pending decisions respect dashboard filter label',()=>{
  const r=byId(buildInsights('HR',facts,null,null));
  assert.equal(r.review.title,'4 đề xuất chờ HR xác nhận'); assert.match(r.review.source,/bộ lọc/);
});
test('Manager pending decisions and completion are actionable',()=>{
  const r=byId(buildInsights('MANAGER',facts,training,null));
  assert.match(r.review.title,/Manager đánh giá/); assert.equal(r['training-review'].tone,'action');
  assert.match(r['training-review'].source,/đội ngũ trực tiếp/);
});
test('Employee cannot receive aggregate analytics',()=>{
  const r=byId(buildInsights('EMPLOYEE',facts,training,analytics));
  assert.equal(r['scope-gap'],undefined); assert.equal(r.capacity,undefined); assert.equal(r.locked,undefined);
  assert.equal(r['personal-gap'].title,'6 yêu cầu kỹ năng chưa đạt'); assert.equal(r.roadmap.path,'/positions');
  assert.equal(r.evidence.path,'/my-skills'); assert.equal(r.learning.title,'5 lượt học cần tiếp tục');
});
test('No roadmap is suggested only for an explicit zero',()=>{
  assert.equal(buildInsights('EMPLOYEE',{},null,null).length,0);
  assert.equal(buildInsights('EMPLOYEE',{roadmaps:1},null,null).length,0);
  assert.equal(buildInsights('EMPLOYEE',{roadmaps:0},null,null)[0].id,'roadmap');
});
test('Analytics sums denominators and counts before computing gaps',()=>{
  const r=byId(buildInsights('HR',null,null,analytics));
  assert.equal(r['scope-gap'].title,'5 yêu cầu kỹ năng chưa đạt');
  assert.match(r['scope-gap'].detail,/7\/12/); assert.equal(r.capacity.title,'3/8 nhân viên phân bổ từ 100%');
  assert.match(r.capacity.source,/17\.12\.2026/); assert.match(r.unallocated.detail,/không khẳng định/);
});
test('Zero totals and missing data do not create bogus rates',()=>{
  assert.deepEqual(buildInsights('ADMIN',{}, {assigned:0,inProgress:0,pendingCompletion:0,overdue:0},{asOf:'2026-12-17',departments:[]}),[]);
  assert.deepEqual(buildInsights('EMPLOYEE',{gap:0,evidence:0},null,null),[]);
});
test('Invalid and negative counts are not recommendations',()=>{
  assert.deepEqual(buildInsights('EMPLOYEE',{gap:-1,evidence:NaN,roadmaps:-1},{assigned:-1,inProgress:2,pendingCompletion:NaN,overdue:-1},null),[]);
});
test('Partial source results retain valid dashboard facts',()=>{
  assert.equal(buildInsights('HR',{pending:1},null,null)[0].id,'review');
  assert.equal(buildInsights('ADMIN',null,training,null)[0].id,'overdue');
});
test('Overdue is first; priority and IDs deterministic, no duplicates',()=>{
  const rows=buildInsights('MANAGER',facts,training,analytics);
  assert.equal(rows[0].id,'overdue');
  assert.deepEqual(rows.map(x=>x.priority),rows.map(x=>x.priority).sort((a,b)=>a-b));
  assert.equal(new Set(rows.map(x=>x.id)).size,rows.length);
  assert.deepEqual(rows,buildInsights('MANAGER',facts,training,analytics));
});
test('Only existing role navigation links are used',()=>{
  const {NAVIGATION_GROUPS} = require('../src/app/layout/navigation-groups.ts');
  for (const role of ['ADMIN','HR','MANAGER','EMPLOYEE']) {
    const allowed=new Set(NAVIGATION_GROUPS.flatMap(g=>g.links.filter(l=>l.roles.includes(role)).map(l=>l.path)));
    for (const item of buildInsights(role,facts,training,analytics)) assert.ok(allowed.has(item.path),`${role}: ${item.path}`);
  }
});
