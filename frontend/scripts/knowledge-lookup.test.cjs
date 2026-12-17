const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const src = fs.readFileSync(path.join(__dirname,'../src/app/features/copilot/knowledge-lookup.ts'),'utf8');
const js = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function('module','exports',js)(mod,mod.exports);
const {validKnowledgeQuestion,parseKnowledgeLookup}=mod.exports;
const ref={id:'skill-gap',title:'Khoảng cách kỹ năng',excerpt:'Ví dụ giả lập',source:'docs/SRS_TRACEABILITY.md',section:'EMPLOYEE V2',sourceCommit:'1f756e66a3e8277b77954979aa0629c5085e75c0',corpusVersion:'skillpath-kb-v1'};
const response=(references=[ref],status='REFERENCES')=>({status,notice:'Tài liệu tham khảo',references});
test('Vietnamese and bounded question, no invalid controls',()=>{
 assert.equal(validKnowledgeQuestion('Khoảng cách kỹ năng?'),true);assert.equal(validKnowledgeQuestion('x'.repeat(600)),true);
 for(const q of [' ','x'.repeat(601),'x\u0000','x\u0085']) assert.equal(validKnowledgeQuestion(q),false);
});
test('valid reference preserves provenance and text',()=>assert.deepEqual(parseKnowledgeLookup(response()),response()));
test('no match is a separate empty state',()=>assert.deepEqual(parseKnowledgeLookup(response([],'NO_MATCH')),response([],'NO_MATCH')));
test('rejects invalid status and inconsistent results',()=>{
 for(const v of [null,{},response([]),response([ref],'NO_MATCH'),response([ref],'ANSWER')]) assert.throws(()=>parseKnowledgeLookup(v));
});
test('rejects duplicates and too many references',()=>{
 assert.throws(()=>parseKnowledgeLookup(response([ref,ref])));assert.throws(()=>parseKnowledgeLookup(response([ref,ref,ref,ref])));
});
test('rejects unapproved paths and malformed metadata',()=>{
 for(const f of [{source:'https://example.com'},{sourceCommit:'fake'},{id:'../x'},{excerpt:''},{title:7}]) assert.throws(()=>parseKnowledgeLookup(response([{...ref,...f}])));
});
test('preserves text literally and drops unknown fields',()=>{
 const v=parseKnowledgeLookup({...response([{...ref,excerpt:'<img src=x onerror=alert(1)>',url:'https://example.com'}]),answer:'untrusted'});
 assert.equal(v.references[0].excerpt,'<img src=x onerror=alert(1)>');assert.equal(v.answer,undefined);assert.equal(v.references[0].url,undefined);
});
