import assert from 'node:assert/strict';
import { join } from 'node:path';

const roles = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
const dashboard = role => role === 'ADMIN' ? '/admin/dashboard' : '/dashboard';

async function checkRail(browser, base, role, login, output) {
  const page = await browser.newPage({ viewport:{width:1440,height:900},locale:'vi-VN' });
  page.setDefaultTimeout(8000);
  try {
    await login(page,base,role);
    const toggle = page.getByRole('button',{name:'Thu gọn thanh điều hướng'});
    const main = page.locator('.shell > .main');
    const rail = page.locator('.shell > .sidebar');
    const initial = await main.evaluate(el=>el.getBoundingClientRect().width);
    assert.equal(await toggle.locator('xpath=ancestor::*[contains(@class,"sp-sidebar-brand")]').count(),1);
    assert.equal(await page.locator('.topbar .sp-compact-toggle').count(),0);
    assert.equal(await page.locator('.shell').evaluate(el=>getComputedStyle(el).transitionDuration),'0.24s');
    await toggle.press('Enter');
    await page.waitForFunction(width=>document.querySelector('.shell > .main').getBoundingClientRect().width > width + 145,initial);
    await page.waitForFunction(()=>document.querySelector('.shell > .sidebar').getBoundingClientRect().width<=73);
    assert.equal(await rail.getByRole('button',{name:'Mở rộng thanh điều hướng'}).count(),1);

    await page.keyboard.press('Tab');
    const firstLink = rail.locator('a.nav-link').first();
    assert.equal(await firstLink.evaluate(el=>el===document.activeElement),true);
    const tooltip = firstLink.locator('.sp-rail-tooltip');
    await tooltip.waitFor({state:'visible'});
    assert.equal(await tooltip.textContent(),await firstLink.locator('.sp-link-label').textContent());
    assert.ok((await tooltip.boundingBox()).x >= (await rail.boundingBox()).width-6,'Tooltip reaches the content side of the rail');
    if (role==='HR') {
      await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.nav-link:focus-visible .sp-rail-tooltip')).opacity) === 1);
      await page.screenshot({path:join(output,'hr-sidebar-compact-tooltip-1440.png')});
    }
    await page.reload();
    await page.getByRole('button',{name:'Mở rộng thanh điều hướng'}).waitFor();
    await page.getByRole('button',{name:'Mở rộng thanh điều hướng'}).press('Enter');
    await page.waitForFunction(width=>Math.abs(document.querySelector('.shell > .main').getBoundingClientRect().width-width)<2,initial);
    assert.ok(await page.locator('.hub-shortcut').first().isVisible());
    assert.equal(new URL(page.url()).pathname,dashboard(role));
  } finally { await page.close(); }
}

async function checkReducedMotion(browser, base, login, output) {
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',locale:'vi-VN'});
  try {
    const reportPromise = page.waitForResponse(response=>response.url().endsWith('/api/my/dashboard') && response.ok());
    await login(page,base,'EMPLOYEE');
    const report = await (await reportPromise).json();
    const bar = page.locator('.sp-hero-progress');
    await bar.waitFor();
    assert.equal(await bar.evaluate(el=>el.value),report.development[0].progress);
    const motion = await page.evaluate(() => ({
      reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      rail: getComputedStyle(document.querySelector('.shell')).transitionDuration,
      hero: getComputedStyle(document.querySelector('.sp-hero-float')).animationName,
      card: getComputedStyle(document.querySelector('.hub-panel')).animationName
    }));
    assert.deepEqual(motion,{reduce:true,rail:'0s',hero:'none',card:'none'});
    const metrics = await page.locator('.sp-metrics--bento').boundingBox();
    const shortcuts = await page.locator('.hub-access').boundingBox();
    assert.ok(metrics.y < shortcuts.y);
    await page.screenshot({path:join(output,'employee-reduced-motion-1440.png')});
  } finally { await page.close(); }
}

async function checkDashboardStates(browser, base, login, fixture, password) {
  const page = await browser.newPage({viewport:{width:1024,height:900},locale:'vi-VN'});
  const api = new URL('/api/',base);
  try {
    const responsePromise = page.waitForResponse(response=>response.url().includes('/api/work-center?') && response.ok());
    await login(page,base,'MANAGER');
    const work = await (await responsePromise).json();
    assert.ok(work.items.length>0,'Manager fixture should have an actionable item');
    await page.locator('.hub-work .sp-dashboard-list a').first().waitFor();
    const adminResponse = await page.request.post(new URL('auth/login',api).href,{data:{username:fixture.ADMIN,password}});
    assert.equal(adminResponse.status(),200);
    const {token} = await adminResponse.json();
    const username = 'v331_empty_' + Date.now().toString(36);
    const created = await page.request.post(new URL('users',api).href,{
      headers:{Authorization:'Bearer '+token},
      data:{username,password,role:'EMPLOYEE',fullName:'Dashboard QA trống'}
    });
    assert.equal(created.status(),201);
    const guest = await browser.newPage({viewport:{width:360,height:900},locale:'vi-VN'});
    guest.setDefaultTimeout(8000);
    try {
      await guest.goto(base+'/login');
      await guest.getByLabel('Tên đăng nhập',{exact:true}).fill(username);
      await guest.getByLabel('Mật khẩu',{exact:true}).fill(password);
      await guest.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await guest.waitForURL('**/dashboard');
      await guest.getByText('Chưa có lộ trình phát triển.',{exact:true}).waitFor();
      await guest.getByText('Bạn không có công việc chờ xử lý.',{exact:true}).waitFor();
      assert.equal(await guest.locator('.sp-hero-progress').count(),0);
      assert.ok(await guest.evaluate(()=>document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 2);
    } finally { await guest.close(); }
  } finally { await page.close(); }
}

export async function verifyEnterprisePolish({browser,base,login,fixture,password,output,capture}) {
  for (const role of roles) {
    await capture('sidebar compact, keyboard tooltip and preference '+role,()=>checkRail(browser,base,role,login,output));
  }
  await capture('reduced motion, KPI order and exact Roadmap progress',()=>checkReducedMotion(browser,base,login,output));
  await capture('dashboard with work and empty employee',()=>checkDashboardStates(browser,base,login,fixture,password));
}
