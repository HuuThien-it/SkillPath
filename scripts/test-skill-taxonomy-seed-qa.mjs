import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve, normalize} from 'node:path';

const client = process.env.SKILLPATH_QA_MYSQL;
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(client && password, 'Use the dedicated Matrix QA MySQL client and QA admin password.');
function mysql(sql, apply = false) {
  const child = spawnSync(client, ['--no-defaults', '--protocol=TCP', '--host=127.0.0.1', '--port=44331',
    '--user=root', '--default-character-set=utf8mb4', '--batch', '--skip-column-names', '--raw',
    '--database=skill_development_db', ...(apply ? ['--init-command=SET @skill_taxonomy_apply=1'] : []), '--execute=' + sql], {encoding: 'utf8'});
  assert.equal(child.status, 0, child.stderr);
  return child.stdout.trim();
}
assert.equal(normalize(mysql('SELECT @@datadir').replace(/[\\/]+$/, '')).toLowerCase(),
  resolve('backups/matrix-qa/mysql-data').toLowerCase());

mysql(`UPDATE skill_taxonomy_descriptions SET label=CASE code
  WHEN '1' THEN 'C?p 1' WHEN '2' THEN 'Cấp 2' WHEN '3' THEN 'C?p 3'
  WHEN '4' THEN 'C?p 4' WHEN '5' THEN 'C?p 5'
  WHEN 'TECHNICAL' THEN 'Chuy?n m?n' WHEN 'SOFT' THEN 'K? n?ng m?m' END, description='';
  INSERT INTO skill_taxonomy_audit (code, changed_by, old_label, new_label, old_description, new_description)
  SELECT '4',id,'Cấp 4','Nâng cao QA','','Mô tả riêng của HR.' FROM user_accounts
  WHERE username='qa_admin' AND NOT EXISTS (SELECT 1 FROM skill_taxonomy_audit WHERE code='4');`);
const select = "SELECT code,HEX(label),HEX(description) FROM skill_taxonomy_descriptions ORDER BY code";
const damaged = mysql(select);
const source = 'source ' + resolve('db/repairs/skill_taxonomy_seed.sql').replaceAll('\\', '/');
assert.match(mysql(source), /\r?\n0$/);
assert.equal(mysql(select), damaged);
assert.match(mysql(source, true), /\r?\n6$/);
const repaired = mysql(select);
assert.match(repaired, /^4\s+433F702034\s*$/m);
assert.match(mysql(source, true), /\r?\n0$/);
assert.equal(mysql(select), repaired);
mysql("UPDATE skill_taxonomy_descriptions SET label='Nâng cao QA', description='Mô tả riêng của HR.' WHERE code='4'");
assert.match(mysql(source, true), /\r?\n0$/);

const base = 'http://127.0.0.1:38131/api';
const auth = await fetch(base + '/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({username: 'qa_admin', password})});
assert.equal(auth.status, 200);
const {token} = await auth.json();
const response = await fetch(base + '/skill-taxonomy', {headers: {Authorization: 'Bearer ' + token}});
assert.equal(response.status, 200);
assert.match(response.headers.get('content-type'), /application\/json/);
const levels = Object.fromEntries((await response.json()).map(entry => [entry.code, entry]));
assert.deepEqual(['1', '2', '3', '4', '5'].map(code => levels[code].label),
  ['Nhận biết', 'Cơ bản', 'Thành thạo', 'Nâng cao QA', 'Chuyên gia']);
assert.equal(levels['1'].description, 'Hiểu khái niệm cơ bản, cần được hướng dẫn.');
assert.equal(levels['4'].description, 'Mô tả riêng của HR.');
assert.equal(levels.TECHNICAL.label, 'Chuyên môn');
assert.equal(levels.SOFT.label, 'Kỹ năng mềm');
assert.ok(['1', '2', '3', '4', '5'].every(code => levels[code].description.length > 0));
console.log('PASS exact repair, dry run, historical HR exclusion, idempotency and MySQL → JDBC → JSON UTF-8.');
