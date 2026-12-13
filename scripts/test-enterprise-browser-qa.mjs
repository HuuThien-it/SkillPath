import assert from 'node:assert/strict';
import { createReadStream, statSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, request as proxy } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';
import { routes } from './generate-system-inventory.mjs';
import { verifyV33Browser } from './test-advanced-matching-browser-qa.mjs';
import { verifyEnterprisePolish } from './test-enterprise-polish-browser-qa.mjs';

const polish = process.argv.includes('--polish');
const polishFocused = process.argv.includes('--polish-focused');

const artifact = resolve(process.env.SKILLPATH_V331_BROWSER_RESULTS ?? 'backend/target/v331-qa/browser');
const fixture = JSON.parse(await readFile(process.env.SKILLPATH_V331_BROWSER_FIXTURE
  ?? 'backend/target/v33-qa/fixture.json', 'utf8'));
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const playwright = process.env.SKILLPATH_QA_PLAYWRIGHT;
assert.ok(password && playwright);
const require = createRequire(import.meta.url);
const {chromium} = require(playwright);
const runs = [
  {name: 'before', api: polish ? 18116 : 18115, web: 14225, source: resolve(process.env.SKILLPATH_V331_WEB_BEFORE
    ?? 'backend/target/v331-qa/before/browser')},
  {name: 'after', api: 18116, web: 14226, source: resolve('frontend/dist/skill-development-web/browser')}
];
const screens = [
  {name: 'admin-dashboard', role: 'ADMIN', path: '/admin/dashboard'},
  {name: 'hr-dashboard', role: 'HR', path: '/dashboard'},
  {name: 'manager-dashboard', role: 'MANAGER', path: '/dashboard'},
  {name: 'employee-dashboard', role: 'EMPLOYEE', path: '/dashboard'},
  {name: 'people-directory', role: 'HR', path: '/hr/employees'},
  {name: 'employee-profile', role: 'HR', path: '/hr/employees/' + fixture.a},
  {name: 'account-settings', role: 'EMPLOYEE', path: '/profile'},
  {name: 'notification-center', role: 'EMPLOYEE', path: '/notifications'}
];

const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.json':'application/json'};

function webServer(run) {
  return createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:' + run.web);
    if (url.pathname.startsWith('/api/')) {
      const upstream = proxy({hostname:'127.0.0.1', port:run.api, path:req.url,
        method:req.method, headers:req.headers}, response => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      });
      upstream.on('error', () => res.writeHead(502).end());
      req.pipe(upstream);
      return;
    }
    let path = resolve(run.source, '.' + decodeURIComponent(url.pathname));
    if (!path.startsWith(run.source + sep) && path !== run.source) {
      res.writeHead(404).end();
      return;
    }
    try { if (!statSync(path).isFile()) path = join(run.source, 'index.html'); }
    catch { path = join(run.source, 'index.html'); }
    res.setHeader('Content-Type', mime[extname(path)] ?? 'application/octet-stream');
    const body = createReadStream(path);
    body.on('error', () => res.writeHead(404).end());
    body.pipe(res);
  });
}

async function login(page, base, role) {
  await page.goto(base + '/login');
  await page.getByLabel('Tên đăng nhập', {exact:true}).fill(fixture[role]);
  await page.getByLabel('Mật khẩu', {exact:true}).fill(password);
  await page.getByRole('button', {name:'Đăng nhập',exact:true}).click();
  await page.waitForURL(url => url.pathname !== '/login');
}

async function assertWidth(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(overflow <= 2, 'Horizontal overflow ' + overflow);
}

async function checkAvatar(browser, base, output) {
  const page = await browser.newPage({viewport:{width:360,height:820},locale:'vi-VN'});
  page.setDefaultTimeout(10000);
  try {
    await login(page, base, 'EMPLOYEE');
    await page.goto(base + '/profile');
    const section = page.getByRole('region', {name:'Ảnh đại diện'});
    const createAvatar = () => page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 208;
      canvas.height = 192;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#6338b4';
      ctx.fillRect(0, 0, 208, 192);
      ctx.fillStyle = '#f3d2fa';
      ctx.beginPath();
      ctx.arc(104, 65, 37, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(104, 170, 64, 51, 0, 0, 2 * Math.PI);
      ctx.fill();
      return canvas.toDataURL('image/png').split(',')[1];
    });
    const picker = section.getByLabel('Chọn tệp ảnh');
    const file = {name:'qa-avatar.png', mimeType:'image/png', buffer:Buffer.from(await createAvatar(),'base64')};
    await picker.setInputFiles(file);
    await section.getByAltText('Xem trước ảnh đại diện').waitFor();
    await section.getByRole('button',{name:'Hủy xem trước'}).click();
    assert.equal(await section.getByAltText('Xem trước ảnh đại diện').count(),0);
    await picker.setInputFiles(file);
    await section.getByRole('button',{name:'Lưu ảnh'}).click();
    await section.getByText('Đã lưu ảnh đại diện.').waitFor();
    await page.locator('.sp-account summary sp-avatar').scrollIntoViewIfNeeded();
    await page.locator('.sp-account summary sp-avatar img').waitFor();
    await page.screenshot({path:join(output,'avatar-uploaded-360.png'),fullPage:true});
    if (polish || polishFocused) {
      const loadPixels = async () => page.evaluate(async () => {
        const session = JSON.parse(sessionStorage.getItem('skillpath.session'));
        const result = await fetch('/api/profile/me/avatar', {headers:{Authorization:'Bearer '+session.token}});
        return Array.from(new Uint8Array(await result.arrayBuffer()));
      });
      const previous = await loadPixels();
      const alternative = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        const draw = canvas.getContext('2d');
        draw.fillStyle = '#155f84';
        draw.fillRect(0,0,96,96);
        return canvas.toDataURL('image/png').split(',')[1];
      });
      await picker.setInputFiles({name:'qa-avatar-replacement.png',mimeType:'image/png',buffer:Buffer.from(alternative,'base64')});
      await section.getByRole('button',{name:'Lưu ảnh'}).click();
      await section.getByText('Đã lưu ảnh đại diện.').waitFor();
      assert.notDeepEqual(await loadPixels(),previous);
    }
    await section.getByRole('button',{name:'Xóa ảnh'}).click();
    await section.getByText('Đã xóa ảnh đại diện.').waitFor();
    await page.locator('.sp-account summary sp-avatar img').waitFor({state:'hidden'});
    await picker.setInputFiles(file);
    await section.getByRole('button',{name:'Lưu ảnh'}).click();
    await section.getByText('Đã lưu ảnh đại diện.').waitFor();

    const open = page.getByRole('button',{name:'Mở điều hướng'});
    await open.focus();
    await open.press('Enter');
    const close = page.getByRole('button',{name:'Đóng điều hướng'});
    await close.waitFor();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Đóng điều hướng');
    await page.keyboard.press('Escape');
    await close.waitFor({state:'hidden'});
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Mở điều hướng');
    await open.press('Enter');
    await page.screenshot({path:join(output,'mobile-drawer-360.png')});
    if (polish || polishFocused) {
      await page.locator('.sp-navigation-backdrop').click({position:{x:345,y:120}});
    } else { await page.keyboard.press('Escape'); }
    await close.waitFor({state:'hidden'});
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Mở điều hướng');
    const account = page.locator('.sp-account summary');
    await account.press('Enter');
    await page.getByRole('button',{name:'Đăng xuất'}).waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await account.evaluate(el=>el.parentElement.open),false);
    await account.press('Enter');
    await page.getByRole('button',{name:'Đăng xuất'}).click();
    await page.waitForURL('**/login');
    await login(page, base, 'MANAGER');
    await page.locator('.sp-account summary sp-avatar').waitFor();
    assert.equal(await page.locator('.sp-account summary sp-avatar img').count(),0);
    await assertWidth(page);
  } finally { await page.close(); }
}

async function checkDirectory(browser, base) {
  const page = await browser.newPage({viewport:{width:1024,height:900},locale:'vi-VN'});
  try {
    await login(page, base, 'HR');
    await page.goto(base+'/hr/employees');
    const search = page.getByRole('searchbox',{name:'Tên nhân viên hoặc username'});
    await search.fill(fixture.EMPLOYEE);
    await search.press('Enter');
    const employee = page.getByRole('button',{name:fixture.names[0],exact:true});
    await employee.waitFor();
    await page.getByRole('button',{name:'Đặt lại'}).click();
    assert.equal(await search.inputValue(),'');
    await search.fill('%_');
    await search.press('Enter');
    await page.getByText('Không tìm thấy nhân viên.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Đặt lại'}).click();
    await employee.click();
    await page.getByRole('heading',{name:fixture.names[0],exact:true}).waitFor();
    await page.getByRole('button',{name:'Về danh sách'}).click();
    await employee.waitFor();
    await assertWidth(page);
    const compact=page.getByRole('button',{name:'Thu gọn thanh điều hướng'});
    await compact.press('Enter');
    assert.equal(await page.locator('.shell').evaluate(el=>el.classList.contains('sp-compact')),true);
    await page.getByRole('button',{name:'Mở rộng thanh điều hướng'}).press('Enter');
  } finally { await page.close(); }
}

async function checkNotifications(browser, base) {
  const origin = 'http://127.0.0.1:18116/api/';
  const request = async (path, {method='GET',credentials,body,status=200}={}) => {
    const headers = { 'Content-Type':'application/json' };
    if (credentials) headers.Authorization = 'Bearer ' + credentials;
    const result = await fetch(origin+path, {method,headers,body:JSON.stringify(body)});
    assert.equal(result.status,status,path);
    const value = await result.text();
    return value ? JSON.parse(value) : null;
  };
  const session = username => request('auth/login',{method:'POST',body:{username,password}});
  const admin = await session(fixture.ADMIN);
  const manager = await session(fixture.MANAGER);
  const employee = await session(fixture.EMPLOYEE);
  const substitute = await request('users',{method:'POST',credentials:admin.token,status:201,body:{
    username:'v331_browser_mgr_'+Date.now().toString(36),fullName:'QA Manager Browser',role:'MANAGER',password
  }});
  for (const managerId of [substitute.id,manager.user.id]) {
    await request('manager-assignments/'+fixture.a,{method:'PUT',credentials:admin.token,body:{managerId}});
  }
  const before = await request('work-center',{credentials:employee.token});
  const unreadDeadline = Date.now() + 15000;
  while ((await request('notifications/unread-count',{credentials:employee.token})).count < 1) {
    assert.ok(Date.now() < unreadDeadline,'Missing unread fixture after reassignment');
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  const page = await browser.newPage({viewport:{width:768,height:860},locale:'vi-VN'});
  try {
    await login(page, base, 'EMPLOYEE');
    await page.goto(base + '/notifications');
    if (polish) {
      await page.getByLabel('Loại thông báo').selectOption('ORG_MANAGER_CHANGED');
      await page.getByRole('button',{name:'Mở chi tiết',exact:true}).first().click();
      await page.waitForURL('**/profile');
      await page.goto(base + '/notifications');
    }
    const unread = page.getByRole('button',{name:'Chưa đọc',exact:true});
    await unread.click();
    const first = page.getByRole('button',{name:'Đánh dấu đã đọc',exact:true}).first();
    await first.waitFor();
    const current = await page.getByRole('button',{name:'Đánh dấu đã đọc',exact:true}).count();
    await first.click();
    await page.waitForFunction(previous =>
      document.querySelectorAll('.sp-notification-item.is-unread').length < previous, current);
    await page.getByRole('button',{name:'Đánh dấu tất cả đã đọc',exact:true}).click();
    await page.getByText('Không có thông báo phù hợp.').waitFor();
    const after = await request('work-center',{credentials:employee.token});
    assert.deepEqual(after.counts,before.counts);
    await page.goto(base + '/work-center');
    await page.getByRole('heading',{name:'Trung tâm công việc'}).waitFor();
    await page.getByRole('button',{name:/Cần xử lý/}).click();
    await assertWidth(page);
  } finally { await page.close(); }
}

const browser = await chromium.launch({channel:'msedge',headless:true});
const results = [];
const flowOnly = process.argv.includes('--flow-only');
async function capture(run, name, perform) {
  try { await perform(); results.push({run, name, state:'PASS'}); }
  catch (failure) {
    results.push({run,name,state:'FAIL',error:failure.message});
    console.error(run, name, failure.message.split('\n')[0]);
  }
}
try {
  await mkdir(artifact,{recursive:true});
  for (const run of (flowOnly || polishFocused ? runs.slice(1) : runs)) {
    const output = join(artifact,run.name);
    await mkdir(output,{recursive:true});
    const base = 'http://127.0.0.1:' + run.web;
    const server = webServer(run);
    await new Promise((done,fail)=>{server.once('error',fail);server.listen(run.web,'127.0.0.1',done);});
    try {
      if (run.name === 'after') await capture(run.name,'avatar + drawer + account isolation',()=>checkAvatar(browser,base,output));
      if (polishFocused) {
        await verifyEnterprisePolish({browser,base,login,fixture,password,output,capture:(name, action)=>capture(run.name,name,action)});
      }
      if (flowOnly || polishFocused) continue;
      for (const width of (run.name === 'before' ? [1440,360] : [1920,1440,1024,768,360])) {
        const guest = await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
        try {
          for (const route of ['/login','/forgot-password']) {
            await capture(run.name,'guest '+route+' '+width,async()=>{
              await guest.goto(base+route);
              await guest.getByRole('heading',{level:1}).first().waitFor();
              await assertWidth(guest);
              if (width===1440 || width===360) {
                await guest.screenshot({path:join(output,route.slice(1)+'-'+width+'.png'),fullPage:true});
              }
            });
          }
        } finally { await guest.close(); }
        for (const role of ['ADMIN','HR','MANAGER','EMPLOYEE']) {
          const page = await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
          await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, request => request.abort());
          try {
            await login(page,base,role);
            for (const screen of screens.filter(item=>item.role===role)) {
              await capture(run.name,screen.name+' '+width,async()=>{
                const serverErrors = [];
                const monitor = response => {
                  if (response.url().startsWith(base+'/api/') && response.status()>=500) {
                    serverErrors.push(new URL(response.url()).pathname);
                  }
                };
                page.on('response',monitor);
                try {
                  await page.goto(base+screen.path);
                  await page.getByRole('heading',{level:1}).first().waitFor();
                  await page.waitForLoadState('networkidle');
                  assert.equal(new URL(page.url()).pathname,screen.path);
                  assert.deepEqual(serverErrors,[]);
                  const path = join(output,screen.name+'-'+width+'.png');
                  if (run.name === 'before') await page.screenshot({path,fullPage:true});
                  await assertWidth(page);
                  if (run.name === 'after') await page.screenshot({path,fullPage:true});
                } finally { page.off('response',monitor); }
              });
            }
            if (run.name === 'after' && width === 1440) {
              for (const route of routes().filter(item=>item.title && item.allowed.includes(role))) {
                const id = route.path.includes('staffing/projects') ? fixture.project : fixture.a;
                const path = route.path.replace(':id',id);
                await capture(run.name,'route '+role+' '+path,async()=>{
                  await page.goto(base+path);
                  await page.getByRole('heading',{level:1}).first().waitFor();
                  assert.equal(new URL(page.url()).pathname,path);
                  await assertWidth(page);
                });
              }
            }
          } finally { await page.close(); }
        }
      }
      const matching = [];
      await verifyV33Browser(browser,base,password,fixture,output,matching);
      for (const result of matching) results.push({run:run.name,name:'matching '+result.role+' '+result.width,...result});
      if (run.name==='after') {
        await capture(run.name,'directory search, reset, detail and compact sidebar',()=>checkDirectory(browser,base));
        await capture(run.name,'notification read, read-all and Work Center',()=>checkNotifications(browser,base));
        if (polish) {
          await verifyEnterprisePolish({browser,base,login,fixture,password,output,capture:(name, action)=>capture(run.name,name,action)});
        }
      }
    } finally {
      server.closeAllConnections();
      await new Promise(done=>server.close(done));
    }
  }
} finally {
  await browser.close();
  await writeFile(join(artifact,flowOnly ? 'avatar-interaction-results.json' : polishFocused ? 'polish-focused.json' : 'results.json'),JSON.stringify(results,null,2));
}
const failed = results.filter(row=>row.state==='FAIL');
const baselineFailures = failed.filter(row=>row.run==='before');
const regressions = failed.filter(row=>row.run==='after');
console.log(JSON.stringify({passed:results.length-failed.length,baselineFailures,regressions},null,2));
if (regressions.length) process.exitCode=1;
