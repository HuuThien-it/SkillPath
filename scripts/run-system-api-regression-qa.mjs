import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

assert.ok(process.env.SKILLPATH_QA_ADMIN_PASSWORD);
const port = Number(process.env.SKILLPATH_FULL_AUDIT_QA_PORT ?? 18092);
const target = resolve(port===18100?'backend/target/v33-qa/clean-regression':port===18099?'backend/target/v33-qa':port===18095?'backend/target/release-qa':'backend/target/full-system-audit');
await mkdir(target, {recursive:true});
assert.ok([18092,18093,18094,18095,18099,18100].includes(port),'Use only a dedicated full-system QA port');
const origin = 'http://127.0.0.1:' + port;
const suites = process.argv.slice(2);
assert.ok(suites.length);
const existing = await fetch(origin+'/api/health');
assert.equal(existing.status,200);
const results = [];
for (const name of suites) {
  assert.match(name,/^test-[\w-]+-qa\.mjs$/);
  const original = await readFile('scripts/'+name,'utf8');
  if (name === 'test-employee-v2-qa.mjs') assert.equal(port,18093,'Employee V2 requires its clean schema');
  if (name === 'test-position-framework-qa.mjs') assert.equal(port,18094,'Position Framework requires its clean schema');
  const script = original.replace(/http:\/\/127\.0\.0\.1:(?:38087|38088|38131|38132|39127)\/api/g,origin+'/api');
  const started = Date.now();
  const result = spawnSync(process.execPath,['--input-type=module','-'], {
    input:script, encoding:'utf8', timeout:120000, maxBuffer:1024*1024, env:process.env
  });
  const state = result.status===0?'PASS':'FAIL';
  await writeFile(resolve(target,name+'.log'), (result.stdout??'')+'\n'+(result.stderr??'')+
    (result.error?'\n'+result.error.message:''),'utf8');
  results.push({suite:name,state,milliseconds:Date.now()-started});
  console.log(state+' '+name);
}
await writeFile(resolve(target,port===18092?'api-results.json':'api-results-'+port+'.json'),JSON.stringify(results,null,2));
if (results.some(row=>row.state==='FAIL')) process.exitCode=1;
