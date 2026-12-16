const {test} = require('node:test');
const assert = require('node:assert/strict');
const {commandsFor, searchCommands, normalizeCommand} = require('../src/app/layout/command-search.ts');
const {NAVIGATION_GROUPS} = require('../src/app/layout/navigation-groups.ts');
for (const role of ['ADMIN','HR','MANAGER','EMPLOYEE']) {
  test(`${role} commands exactly match allowed navigation`, () => {
    const commands = commandsFor(NAVIGATION_GROUPS, role);
    const expected = [...new Set(NAVIGATION_GROUPS.flatMap(g=>g.links.filter(l=>l.roles.includes(role)).map(l=>l.path)))];
    assert.deepEqual(commands.map(c=>c.path),expected);
    assert.equal(searchCommands(commands,'ho so').some(c=>c.path==='/profile'),true);
    assert.equal(searchCommands(commands,'zzz-no-match-zzz').length,0);
    assert.equal(searchCommands(commands,'').length,commands.length);
  });
}
test('role isolation and unknown role',()=>{
  assert.equal(searchCommands(commandsFor(NAVIGATION_GROUPS,'EMPLOYEE'),'talent analytics').length,0);
  assert.equal(commandsFor(NAVIGATION_GROUPS,'EMPLOYEE').some(c=>c.path==='/admin/users'),false);
  assert.equal(commandsFor(NAVIGATION_GROUPS,undefined).length,0);
  assert.equal(commandsFor(NAVIGATION_GROUPS,'UNKNOWN').length,0);
});
test('Vietnamese normalization and exact ranking',()=>{
  assert.equal(normalizeCommand(' ĐÀO  TẠO! '),'dao tao');
  assert.equal(searchCommands(commandsFor(NAVIGATION_GROUPS,'EMPLOYEE'),'ky nang cua toi')[0].path,'/my-skills');
  assert.equal(searchCommands(commandsFor(NAVIGATION_GROUPS,'HR'),'phan tich nhan tai')[0].path,'/talent-analytics');
});
