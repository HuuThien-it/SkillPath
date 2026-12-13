import assert from 'node:assert/strict';
import {createServer,request as proxy} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname,join,resolve,sep} from 'node:path';
import {routes} from './generate-system-inventory.mjs';
import {verifyReleaseBrowser} from './test-release-browser-qa.mjs';
import {verifyPr17Browser} from './test-pr17-browser-qa.mjs';
import {verifyV33Browser} from './test-advanced-matching-browser-qa.mjs';

const v33=process.argv.includes('--v33');
const release=process.argv.includes('--release');
const pr17=process.argv.includes('--pr17');
const pr17Before=process.argv.includes('--pr17-before');
const qaPath=resolve(v33?'backend/target/v33-qa':pr17||pr17Before?'backend/target/pr17-qa':release?'backend/target/release-qa':'backend/target/full-system-audit');
const apiPort=v33?18099:pr17?18097:pr17Before||release?18095:18092;
const webPort=v33?14219:pr17||pr17Before?14217:release?14215:14212;
const base='http://127.0.0.1:'+webPort;
const web=resolve('frontend/dist/skill-development-web/browser');
const fixture=JSON.parse(await readFile(join(pr17Before?resolve('backend/target/release-qa'):qaPath,'fixture.json'),'utf8'));
const password=process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const playwright=process.env.SKILLPATH_QA_PLAYWRIGHT ?? resolve('backend/target/browser-tools/node_modules/playwright-core');
const {chromium}=createRequire(import.meta.url)(playwright);
const output=join(qaPath,'edge');
await mkdir(output,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.ico':'image/x-icon','.json':'application/json'};
const server=createServer((req,res)=>{
  const url=new URL(req.url,base);
  if (url.pathname.startsWith('/api/')) {
    const upstream=proxy({hostname:'127.0.0.1',port:apiPort,path:req.url,method:req.method,headers:req.headers},remote=>{
      res.writeHead(remote.statusCode,remote.headers);
      remote.pipe(res);
    });
    upstream.on('error',()=>res.writeHead(502).end());
    req.pipe(upstream);
    return;
  }
  let candidate=resolve(web,'.'+decodeURIComponent(url.pathname));
  if (!candidate.startsWith(web+sep)&&candidate!==web) { res.writeHead(404).end(); return; }
  try { if (!statSync(candidate).isFile()) candidate=join(web,'index.html'); }
  catch { candidate=join(web,'index.html'); }
  res.setHeader('Content-Type',mime[extname(candidate)]??'application/octet-stream');
  const stream=createReadStream(candidate);
  stream.on('error',()=>res.writeHead(404).end());
  stream.pipe(res);
});
await new Promise((done,fail)=>{server.once('error',fail);server.listen(webPort,'127.0.0.1',done);});
const browser=await chromium.launch({channel:'msedge',headless:true});
const results=[];
const rolePaths=routes().filter(it=>it.title&&!it.allowed.includes('GUEST'));
const routeId=route=>route.path.includes('staffing/projects')?fixture.project:fixture.employee;

async function inspect(page,role,width,path,expectedTitle) {
  const errors=[];
  const fail=err=>errors.push(err.message);
  const responseBad=res=>{
    if (res.url().startsWith(base+'/api/')&&res.status()>=500) errors.push(new URL(res.url()).pathname+' HTTP '+res.status());
  };
  page.on('pageerror',fail);
  page.on('response',responseBad);
  const concrete=path.replace(':id',String(routeId({path})));
  try {
    const response=await page.goto(base+concrete);
    assert.equal(response.status(),200);
    await page.getByRole('heading',{level:1}).first().waitFor({timeout:9000});
    await page.waitForLoadState('networkidle');
    assert.equal(new URL(page.url()).pathname,concrete);
    const layout=await page.evaluate(()=>({
      client:document.documentElement.clientWidth, width:document.documentElement.scrollWidth,
      title:document.title, heading:document.querySelector('h1')?.textContent?.trim()
    }));
    assert.ok(layout.width<=layout.client+2,'Horizontal overflow '+layout.width+'/'+layout.client);
    assert.ok(layout.heading&&layout.title.includes('SkillPath'));
    assert.deepEqual(errors,[]);
    await page.screenshot({path:join(output,role+'-'+width+'-'+concrete.replace(/^\/|[\/:]+/g,'-')+'.png'),fullPage:true});
    return {role,width,path,expectedTitle,heading:layout.heading,state:'PASS'};
  } catch(error) {
    return {role,width,path,state:'FAIL',error:String(error.message).split('\n')[0],details:errors};
  } finally {
    page.removeListener('pageerror',fail);
    page.removeListener('response',responseBad);
  }
}

try {
  if (v33) await verifyV33Browser(browser,base,password,fixture,output,results);
  else if (pr17||pr17Before) await verifyPr17Browser(browser,base,password,fixture,output,results,pr17Before);
  else if (release) await verifyReleaseBrowser(browser,base,password,fixture,output,results);
  else for (const width of [1440,768,360]) {
    const guest=await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
    for (const route of routes().filter(it=>it.title&&it.allowed.includes('GUEST'))) {
      results.push(await inspect(guest,'GUEST',width,route.path,route.title));
    }
    await guest.close();
    for (const [role,user] of Object.entries(fixture.accounts)) {
      const page=await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
      try {
        await page.goto(base+'/login');
        await page.getByLabel('Tên đăng nhập',{exact:true}).fill(user);
        await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL(url=>url.pathname!=='/login',{timeout:10000});
        for (const route of rolePaths.filter(it=>it.allowed.includes(role))) {
          results.push(await inspect(page,role,width,route.path,route.title));
        }
        const blocked=role==='ADMIN'?'/my-skills':'/admin/users';
        await page.goto(base+blocked);
        await page.waitForURL(url=>url.pathname!==blocked,{timeout:5000});
        results.push({role,width,path:blocked,state:'PASS',check:'guard redirect'});
      } catch(err) {
        results.push({role,width,state:'FAIL',error:String(err.message).split('\n')[0]});
      } finally { await page.close(); }
    }
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(done=>server.close(done));
  await writeFile(join(qaPath,pr17Before?'browser-before.json':'browser-results.json'),JSON.stringify(results,null,2));
}
const passed=results.filter(row=>row.state==='PASS').length;
const failed=results.filter(row=>row.state==='FAIL');
console.log(JSON.stringify({passed,failed,screenshots:v33?undefined:release||pr17||pr17Before?passed:passed-12},null,2));
if (failed.length) process.exitCode=1;
