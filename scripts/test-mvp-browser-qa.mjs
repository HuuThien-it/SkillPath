import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT);
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const apiPort = Number(process.env.SKILLPATH_QA_PORT ?? 38088);
assert.ok(password);
const root = resolve('frontend/dist/skill-development-web/browser');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path.startsWith('/api/')) {
    const proxy = request({ hostname: '127.0.0.1', port: apiPort, path: req.url, method: req.method,
      headers: req.headers }, upstream => {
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
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' }).end(content);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  async function login(username, width = 1440) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(10000);
    await page.goto(url + '/login');
    await page.locator('#login-username').fill(username);
    await page.locator('#login-username').press('Tab');
    assert.equal(await page.locator('#login-password').evaluate(el => document.activeElement === el), true);
    await page.locator('#login-password').fill(password);
    await page.locator('#login-password').press('Enter');
    await page.waitForURL('**/dashboard');
    return page;
  }
  async function noOverflow(page, route) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), route + ' overflows');
  }
  const hr = await login('qa_hr');
  await hr.getByRole('heading', { name: 'Dashboard năng lực' }).waitFor();
  await hr.getByText('Tổng hợp năng lực nhân viên toàn hệ thống.').waitFor();
  await hr.goto(url + '/positions');
  await hr.getByRole('heading', { name: 'Khung năng lực theo vị trí' }).waitFor();
  await hr.getByLabel('Tên vị trí', { exact: true }).fill('Java Developer Browser QA');
  await hr.getByRole('button', { name: 'Thêm kỹ năng', exact: true }).click();
  await hr.locator('fieldset .entry select').selectOption({ label: 'Java' });
  await hr.getByLabel('Cấp độ yêu cầu').fill('4');
  await hr.getByRole('button', { name: 'Lưu khung năng lực' }).click();
  await hr.getByText('Đã lưu khung năng lực.').waitFor();
  const catalog = hr.locator('app-course-catalog');
  await catalog.getByLabel('Tên khóa học').fill('Java cấp 4 Browser QA');
  await catalog.locator('select[name=skill]').selectOption({ label: 'Java' });
  await catalog.locator('select[name=level]').selectOption({ label: '4/5' });
  await catalog.getByRole('button', { name: 'Thêm khóa học' }).click();
  await catalog.getByText('Đã lưu khóa học.').waitFor();
  await hr.close();
  console.log('PASS browser desktop HR dashboard, create position and course; keyboard login');

  const employee = await login('qa_employee', 360);
  await employee.goto(url + '/positions');
  await employee.locator('main select').first().selectOption({ label: 'Java Developer Browser QA' });
  const row = employee.getByRole('row').filter({ hasText: 'Java' });
  await row.waitFor();
  assert.deepEqual((await row.getByRole('cell').allTextContents()).slice(0, 4), ['Java', '3', '4', '1']);
  await noOverflow(employee, 'Skill Gap at 360px');
  await employee.goto(url + '/roadmap');
  await employee.locator('main select').first().selectOption({ label: 'Java Developer Browser QA' });
  await employee.getByRole('button', { name: 'Tạo hoặc mở lộ trình' }).click();
  await employee.getByText('Java cấp 4 Browser QA', { exact: true }).waitFor();
  await employee.getByLabel('Tiến độ (%)').fill('60');
  await employee.getByRole('button', { name: 'Lưu tiến độ' }).click();
  await employee.getByText('Tiến độ tổng thể 60%').waitFor();
  await noOverflow(employee, 'Roadmap at 360px');
  await employee.goto(url + '/my-skills');
  const evidence = employee.locator('app-evidence').first();
  await evidence.locator('select').selectOption({ label: 'Java' });
  await evidence.getByLabel('Tên chứng chỉ').fill('Chứng chỉ Browser QA');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
  await evidence.locator('input[type=file]').setInputFiles({ name: 'cert.png', mimeType: 'image/png', buffer: png });
  await evidence.getByRole('button', { name: 'Tải lên' }).click();
  await evidence.getByText('Chứng chỉ Browser QA').waitFor();
  const download = employee.waitForEvent('download');
  await evidence.locator('p').filter({ hasText: 'Chứng chỉ Browser QA' }).getByRole('button', { name: 'Tải xuống' }).click();
  assert.match((await download).suggestedFilename(), /^evidence-\d+\.png$/);
  await noOverflow(employee, 'My Skills at 360px');
  await employee.close();
  console.log('PASS browser mobile Employee Skill Gap, Roadmap and progress, certificate upload/download, no page overflow');

  const manager = await login('qa_manager_b', 360);
  await manager.getByRole('heading', { name: 'Dashboard năng lực' }).waitFor();
  await manager.getByText('Nhân viên được phân công trực tiếp cho bạn.').waitFor();
  await manager.locator('app-competency-dashboard section').first().getByText('1', { exact: true }).waitFor();
  await noOverflow(manager, 'Dashboard at 360px');
  console.log('PASS browser Manager dashboard at 360px shows one assigned employee');
} finally {
  if (browser) await browser.close();
  server.closeAllConnections();
  server.close();
}
