import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';

const api='http://127.0.0.1:18099/api';
const fixture=JSON.parse(await readFile('backend/target/v33-qa/fixture.json','utf8'));
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const login=await fetch(api+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},
  body:JSON.stringify({username:fixture.HR,password})});
assert.equal(login.status,200);
const token=(await login.json()).token;
const headers={authorization:'Bearer '+token,'content-type':'application/json'};
const matching='/staffing/roles/'+fixture.role+'/matching';
const methods=[
  ['Ranked list',matching+'?size=20',{}],
  ['Availability filter',matching+'?size=20&availability=AVAILABLE&'+new URLSearchParams(fixture.window),{}],
  ['Comparison',matching+'/compare',{method:'POST',body:JSON.stringify({employeeIds:[fixture.a,fixture.b],window:fixture.window})}]
];
const concurrency=8;
const samples=60;
const output=[];
for(const [name,path,options] of methods){
  const query=async()=> {
    const response=await fetch(api+path,{...options,headers,signal:AbortSignal.timeout(12000)});
    if(!response.ok) throw new Error('HTTP '+response.status);
    return response.json();
  };
  const warm=await query();
  if(name==='Ranked list') assert.ok(warm.total>=1000,'Use a QA schema with 1,000 synthetic Employees');
  let index=0, errors=0;
  const timings=[];
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(index++<samples){
      const start=performance.now();
      try{await query();}catch{errors++;}
      timings.push(performance.now()-start);
    }
  }));
  timings.sort((a,b)=>a-b);
  output.push({name,samples,concurrency,medianMs:Math.round(timings[29]),
    p95Ms:Math.round(timings[56]),errors,errorRate:errors/samples});
}
await writeFile('backend/target/v33-qa/performance.json',JSON.stringify(output,null,2));
console.log(JSON.stringify(output));
if(output.some(test=>test.errors)) process.exitCode=1;
