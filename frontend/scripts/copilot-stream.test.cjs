const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
function load(name) {
  const source=fs.readFileSync(path.join(__dirname,'../src/app/features/copilot',name+'.ts'),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}}; new Function('module','exports',compiled)(mod,mod.exports);return mod.exports;
}
const {CopilotStreamReader}=load('copilot-stream');
const {inline}=load('copilot-format');
const frame=e=>'data: '+JSON.stringify(e)+'\n\n';
const done={type:'done',model:'gemini-test',cached:false,elapsedMs:120,firstTextMs:40};
test('split cumulative SSE events, Vietnamese, no duplicate chunks',()=>{
  const r=new CopilotStreamReader(), a=frame({type:'delta',text:'Xin chào'}), b=frame(done);
  assert.deepEqual(r.read(a.slice(0,13)),[]);assert.deepEqual(r.read(a),[{type:'delta',text:'Xin chào'}]);
  assert.deepEqual(r.read(a+b),[done]);assert.deepEqual(r.read(a+b),[]);assert.equal(r.complete(),true);
});
test('multiple frames in one download event and CRLF',()=>{
  const r=new CopilotStreamReader(), s=(frame({type:'delta',text:'a\nb'})+frame(done)).replace(/\n/g,'\r\n');
  assert.equal(r.read(s).length,2);assert.equal(r.complete(),true);
});
test('missing terminal or trailing partial frame is not complete',()=>{
  const r=new CopilotStreamReader(), a=frame({type:'delta',text:'abc'});r.read(a);assert.equal(r.complete(),false);
  r.read(a+frame(done)+'data: ');assert.equal(r.complete(),false);
});
test('error terminal remains distinguishable from success',()=>{
  const r=new CopilotStreamReader();assert.deepEqual(r.read(frame({type:'error',status:504})),[{type:'error',status:504}]);
  assert.equal(r.complete(),true);
});
test('reject malformed frames, post-terminal data, excessive text',()=>{
  assert.throws(()=>new CopilotStreamReader().read('data: {bad}\n\n'));
  assert.throws(()=>new CopilotStreamReader().read(frame(done)+frame({type:'delta',text:'x'})));
  assert.throws(()=>new CopilotStreamReader().read(frame({type:'delta',text:'x'.repeat(12001)})));
});
test('inline math fallback and code remain literal where required',()=>{
  assert.equal(inline('Áp dụng: $(18 / 30) \\times 100 = 60\\%$.').map(s=>s.text).join(''),'Áp dụng: (18 / 30) × 100 = 60%.');
  assert.equal(inline('`$x$`')[0].text,'$x$');
});
