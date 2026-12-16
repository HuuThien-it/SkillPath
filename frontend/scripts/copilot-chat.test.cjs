const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const src = fs.readFileSync(path.join(__dirname,'../src/app/features/copilot/copilot-chat.ts'),'utf8');
const js = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}}; new Function('module','exports',js)(mod,mod.exports);
const {chatHistory, validChatQuestion}=mod.exports;
test('only latest three complete exchanges',()=>{
 const turns=[1,2,3,4].map(n=>({question:'q'+n,answer:'a'+n}));
 assert.deepEqual(chatHistory([...turns,{question:'q5',answer:''}]),turns.slice(-3));
});
test('history is bounded and copied',()=>{
 const t={question:'x'.repeat(601),answer:'y'.repeat(1601)}; const [h]=chatHistory([t]);
 assert.equal(h.question.length,600);assert.equal(h.answer.length,1600);assert.notEqual(t,h);
});
test('question validation handles Vietnamese, blank and limits',()=>{
 assert.equal(validChatQuestion('Học Java?'),true);assert.equal(validChatQuestion(' '),false);
 assert.equal(validChatQuestion('x'.repeat(600)),true);assert.equal(validChatQuestion('x'.repeat(601)),false);
});
