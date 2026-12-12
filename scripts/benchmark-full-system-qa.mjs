import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {login,request} from './full-system-qa-http.mjs';

const file='backend/target/full-system-audit/fixture.json';
const fixture=JSON.parse(await readFile(file,'utf8'));
const hr=await login(fixture.accounts.HR,process.env.SKILLPATH_QA_ADMIN_PASSWORD);
const employee=await login(fixture.accounts.EMPLOYEE,process.env.SKILLPATH_QA_ADMIN_PASSWORD);
const [position,project]=await Promise.all([
  request('/employee-positions/me',employee),request('/staffing/projects/'+fixture.project,hr)
]);
assert.equal(position.status,200);
assert.equal(project.status,200);
const cases=[
  ['People Search','/people-search?size=20',hr],
  ['Skill Matrix','/skill-matrix?size=20',hr],
  ['Skill Gap','/positions/'+position.data.positionId+'/gap',employee],
  ['Dashboard','/dashboard/competencies',hr],
  ['Candidate Matching','/staffing/roles/'+project.data.roles[0].role.id+'/candidates?size=20',hr],
  ['Work Center','/work-center',hr]
];
const concurrency=12;
const samples=60;
const results=[];
for (const [name,path,token] of cases) {
  await request(path,token);
  const timing=[];
  let errors=0;
  let next=0;
  await Promise.all(Array.from({length:concurrency},async()=>{
    while (next++<samples) {
      const started=performance.now();
      try { if ((await request(path,token)).status!==200) errors++; }
      catch { errors++; }
      timing.push(performance.now()-started);
    }
  }));
  timing.sort((a,b)=>a-b);
  const percentile=fraction=>Math.round(timing[Math.ceil(samples*fraction)-1]);
  results.push({name,samples,concurrency,medianMs:percentile(.5),p95Ms:percentile(.95),errors});
}
await mkdir('backend/target/full-system-audit',{recursive:true});
await writeFile('backend/target/full-system-audit/performance.json',JSON.stringify(results,null,2));
console.log(JSON.stringify(results));
if (results.some(row=>row.errors)) process.exitCode=1;
