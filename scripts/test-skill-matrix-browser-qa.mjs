import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';

const {chromium} = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT);
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Run after test-skill-matrix-qa.mjs against the isolated matrix QA instance.');
const tag = process.env.SKILLPATH_QA_TAG ?? 'matrix';
const root = resolve('frontend/dist/skill-development-web/browser');
const evidence = resolve('backups/matrix-qa/screenshots');
await mkdir(evidence, {recursive: true});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path.startsWith('/api/')) {
    const proxy = request({hostname: '127.0.0.1', port: 38131, path: req.url, method: req.method,
      headers: req.headers}, upstream => {
      res.writeHead(upstream.statusCode, upstream.headers);
      upstream.pipe(res);
    });
    proxy.on('error', () => res.writeHead(502).end());
    req.pipe(proxy);
    return;
  }
  const file = resolve(root, '.' + (extname(path) ? path : '/index.html'));
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const content = await readFile(file);
    res.writeHead(200, {'Content-Type': mime[extname(file)] ?? 'application/octet-stream'}).end(content);
  } catch { res.writeHead(404).end(); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const url = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({channel: 'msedge', headless: true});
  const fixtures = {admin: 'qa_admin', hr: 'mx_hr_' + tag, manager: 'mx_manager_' + tag, employee: 'mx_a_' + tag};
  for (const [role, username] of Object.entries(fixtures)) {
    const page = await browser.newPage({viewport: {width: 1440, height: 900}});
    page.setDefaultTimeout(30000);
    await page.goto(url + '/login', {waitUntil: 'domcontentloaded'});
    await page.locator('#login-username').fill(username);
    await page.locator('#login-password').fill(password);
    await page.locator('#login-password').press('Enter');
    await page.waitForURL('**/dashboard');
    if (role === 'employee') {
      await page.goto(url + '/positions?view=matrix', {waitUntil: 'domcontentloaded'});
      await page.getByRole('heading', {name: 'Ma trận năng lực cá nhân'}).waitFor();
      await page.getByText('Đáp ứng 50%', {exact: false}).waitFor();
      await page.getByText('Java', {exact: true}).waitFor();
    } else {
      const item = page.getByRole('link', {name: 'Ma trận kỹ năng'});
      assert.equal(await item.locator('use').getAttribute('href'), 'icons/outline.svg#grid-3x3');
      await item.click();
      await page.waitForURL('**/skill-matrix');
      await page.goto(url + '/skill-matrix?skillIds=1,2,3,4,5', {waitUntil: 'domcontentloaded'});
      await page.getByLabel('Phòng ban', {exact: true}).fill('Matrix Lab ' + tag);
      await page.getByLabel('Loại kỹ năng').selectOption('TECHNICAL');
      await page.getByRole('button', {name: 'Áp dụng', exact: true}).click();
      await page.getByText('Bao phủ theo ngưỡng chung', {exact: true}).waitFor();
      if (role !== 'admin') {
        const grid = page.getByRole('region', {name: 'Ma trận kỹ năng, có thể cuộn'});
        await grid.waitFor();
        const link = grid.getByRole('link', {name: /Matrix, Twin/}).first();
        await link.focus();
        assert.ok(await link.evaluate(element => element === document.activeElement));
        await page.getByRole('button', {name: 'Xem người đạt Java'}).click();
        await page.getByText('Đang lọc nhân viên đạt ngưỡng', {exact: false}).waitFor();
        assert.equal(await grid.getByRole('link', {name: /Matrix, Twin/}).count(), 1);
        await page.getByRole('button', {name: 'Bỏ lọc nhân viên theo kỹ năng'}).click();
        await grid.waitFor();
        const profile = await link.getAttribute('href');
        await link.click();
        await page.waitForURL(url + profile);
        await page.goBack({waitUntil: 'domcontentloaded'});
        await grid.waitFor();
        assert.equal(await page.getByLabel('Phòng ban', {exact: true}).inputValue(), 'Matrix Lab ' + tag);
      } else {
        assert.equal(await page.locator('sp-matrix-grid').count(), 0);
      }
      const [download] = await Promise.all([
        page.waitForEvent('download'), page.getByRole('button', {name: 'Xuất CSV'}).click()
      ]);
      assert.equal(download.suggestedFilename(), 'skillpath-matrix.csv');
    }
    for (const width of [1440, 768, 360]) {
      await page.setViewportSize({width, height: 900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
        role + ' overflows at ' + width);
      if (width === 360 && ['hr', 'manager'].includes(role)) {
        const grid = page.getByRole('region', {name: 'Ma trận kỹ năng, có thể cuộn'});
        assert.ok(await grid.evaluate(el => el.scrollWidth > el.clientWidth));
        await grid.evaluate(el => { el.scrollLeft = 140; });
        assert.ok(await grid.evaluate(el => el.scrollLeft > 0));
        assert.equal(await grid.locator('thead th').first().evaluate(el => getComputedStyle(el).position), 'sticky');
        await grid.evaluate(el => { el.scrollLeft = 0; });
      }
      if (width === 1440 || width === 360) await page.screenshot({path: resolve(evidence, role + '-' + width + '.png'), fullPage: true});
    }
    if (role === 'hr') {
      await page.getByLabel('Nhân viên', {exact: true}).fill('No matching name');
      await page.getByRole('button', {name: 'Áp dụng', exact: true}).click();
      await page.getByText('Không có nhân viên phù hợp trong phạm vi.').waitFor();
      await page.route(url => url.pathname === '/api/skill-matrix', route => route.fulfill({status: 503, json: {detail: 'QA API unavailable'}}));
      await page.getByRole('button', {name: 'Đặt lại'}).click();
      await page.getByRole('alert').filter({hasText: 'QA API unavailable'}).waitFor();
    }
    await page.close();
    console.log('PASS Edge', role, '1440, 768, 360');
  }
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
