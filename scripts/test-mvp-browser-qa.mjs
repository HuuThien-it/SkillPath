import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT);
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
const apiPort = Number(process.env.SKILLPATH_QA_PORT ?? 38088);
assert.ok(password);
const root = resolve(process.env.SKILLPATH_QA_WEB_ROOT ?? 'frontend/dist/skill-development-web/browser');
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
  async function api(path, token, data) {
    const response = await fetch(url + '/api' + path, {
      method: data ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: data ? JSON.stringify(data) : undefined
    });
    assert.ok(response.ok, path + ' returned ' + response.status);
    return response.json();
  }

  const suffix = Date.now().toString(36);
  const positionName = 'Java Developer Browser QA ' + suffix;
  const courseName = 'Java cấp 4 Browser QA ' + suffix;
  const reviewComment = 'Browser QA reviewed the evidence ' + suffix;
  const certificateTitle = 'Chứng chỉ Browser QA ' + suffix;

  const hr = await login('qa_hr');
  await hr.getByRole('heading', { name: 'Dashboard năng lực' }).waitFor();
  await hr.getByText('Tổng hợp năng lực nhân viên toàn hệ thống.').waitFor();
  await hr.goto(url + '/positions');
  await hr.getByRole('heading', { name: 'Khung năng lực theo vị trí' }).waitFor();
  await hr.getByLabel('Tên vị trí', { exact: true }).fill(positionName);
  await hr.getByRole('button', { name: 'Thêm kỹ năng', exact: true }).click();
  await hr.locator('fieldset .entry select').selectOption({ label: 'Java' });
  await hr.getByLabel('Cấp độ yêu cầu').fill('4');
  await hr.getByRole('button', { name: 'Lưu khung năng lực' }).click();
  await hr.getByText('Đã lưu khung năng lực.').waitFor();
  const catalog = hr.locator('app-course-catalog');
  await catalog.getByLabel('Tên khóa học').fill(courseName);
  await catalog.locator('select[name=skill]').selectOption({ label: 'Java' });
  await catalog.locator('select[name=level]').selectOption({ label: '4/5' });
  await catalog.getByRole('button', { name: 'Thêm khóa học' }).click();
  await catalog.getByText('Đã lưu khóa học.').waitFor();
  await hr.close();
  console.log('PASS browser desktop HR dashboard, create position and course; keyboard login');

  const employeeToken = (await api('/auth/login', null, { username: 'qa_employee', password })).token;
  await api('/my/skill-requests', employeeToken, {skillId: 3, selfLevel: 4});
  const desktopManager = await login('qa_manager_b');
  await desktopManager.getByRole('heading', {name: 'Tổng quan Manager'}).waitFor();
  await desktopManager.getByRole('link', {name: 'Đánh giá kỹ năng'}).click();
  const managerAngular = desktopManager.getByRole('row').filter({hasText: 'Angular'});
  await managerAngular.getByRole('button', {name: 'Duyệt', exact: true}).click();
  await desktopManager.getByRole('dialog').getByLabel(/Nhận xét/).fill('Manager Browser QA');
  await desktopManager.getByRole('button', {name: 'Lưu quyết định'}).click();
  await desktopManager.getByText('Đã duyệt; yêu cầu được chuyển sang HR.').waitFor();
  await desktopManager.getByLabel('Trạng thái').selectOption({label: 'Chờ HR'});
  await desktopManager.getByRole('button', {name: 'Áp dụng'}).click();
  await managerAngular.getByText('Lịch sử xét duyệt').click();
  await managerAngular.getByText('Manager Browser QA').waitFor();
  await noOverflow(desktopManager, 'Manager approvals desktop');
  await desktopManager.close();
  console.log('PASS browser Manager desktop queue, review and history');
  const mobileHr = await login('qa_hr', 360);
  await mobileHr.getByLabel('Phòng ban').selectOption({label: 'Engineering HR QA'});
  await mobileHr.getByRole('button', {name: 'Áp dụng'}).click();
  await mobileHr.getByRole('row').filter({hasText: 'Engineering HR QA'}).waitFor();
  const csv = mobileHr.waitForEvent('download');
  await mobileHr.getByRole('button', {name: 'Xuất CSV'}).click();
  assert.equal((await csv).suggestedFilename(), 'skillpath-hr.csv');
  await noOverflow(mobileHr, 'HR Dashboard at 360px');

  await mobileHr.goto(url + '/approvals');
  const angular = mobileHr.getByRole('row').filter({hasText: 'Angular'});
  await angular.getByRole('button', {name: 'Xác nhận', exact: true}).click();
  assert.equal(await mobileHr.getByRole('button', {name: 'Lưu quyết định'}).isEnabled(), false);
  await mobileHr.locator('#ap-comment').fill(reviewComment);
  await mobileHr.getByRole('button', {name: 'Lưu quyết định'}).click();
  await mobileHr.getByText('Đã xác nhận và cập nhật hồ sơ năng lực nhân viên.').waitFor();
  await mobileHr.getByLabel('Trạng thái').selectOption({label: 'HR đã xác nhận'});
  await mobileHr.getByRole('button', {name: 'Áp dụng'}).click();
  const reviewed = angular.filter({hasText: reviewComment});
  await reviewed.getByText('Lịch sử xét duyệt').click();
  await reviewed.getByText(reviewComment).waitFor();
  await noOverflow(mobileHr, 'HR Approvals at 360px');

  await mobileHr.goto(url + '/hr/employees');
  await mobileHr.getByLabel('Tên nhân viên').fill('qa_employee');
  await mobileHr.getByRole('button', {name: 'Tìm kiếm', exact: true}).click();
  await mobileHr.getByRole('button', {name: 'qa_employee', exact: true}).click();
  await mobileHr.getByRole('heading', {name: 'qa_employee', exact: true}).waitFor();
  await mobileHr.getByText('Angular · 4/5', {exact: true}).waitFor();
  await mobileHr.getByText('qa_manager_b · Đang phụ trách').waitFor();
  const certificate = mobileHr.getByRole('listitem').filter({hasText: 'QA Java certificate'});
  const file = mobileHr.waitForEvent('download');
  await certificate.getByRole('button', {name: 'Tải tệp'}).click();
  assert.match((await file).suggestedFilename(), /^minh-chung-\d+\.png$/);
  await mobileHr.getByRole('button', {name: 'Java Developer QA', exact: true}).click();
  await mobileHr.getByText(/^Tiến độ \d+%$/).waitFor();
  await noOverflow(mobileHr, 'HR Employee Profile at 360px');

  await mobileHr.goto(url + '/hr/training');
  await mobileHr.getByRole('heading', {name: 'Kỹ năng cần bổ sung'}).waitFor();
  await mobileHr.getByRole('cell', {name: 'Java Developer QA', exact: true}).waitFor();
  await noOverflow(mobileHr, 'HR Training at 360px');
  await mobileHr.close();
  console.log('PASS browser HR mobile reports/CSV, approve/history, employee profile/evidence/roadmap and training');

  const employee = await login('qa_employee', 360);
  await employee.goto(url + '/hr/employees');
  await employee.waitForURL('**/dashboard');
  await employee.goto(url + '/positions');
  await employee.locator('main select').first().selectOption({ label: positionName });
  const row = employee.getByRole('row').filter({ hasText: 'Java' });
  await row.waitFor();
  assert.deepEqual((await row.getByRole('cell').allTextContents()).slice(0, 4), ['Java', '3', '4', '1']);
  await noOverflow(employee, 'Skill Gap at 360px');
  await employee.goto(url + '/roadmap');
  await employee.locator('main select').first().selectOption({ label: positionName });
  await employee.getByRole('button', { name: 'Tạo hoặc mở lộ trình' }).click();
  await employee.getByText(courseName, { exact: true }).waitFor();
  await employee.getByLabel('Tiến độ (%)').fill('60');
  await employee.getByRole('button', { name: 'Lưu tiến độ' }).click();
  await employee.getByText('Tiến độ tổng thể 60%').waitFor();
  await noOverflow(employee, 'Roadmap at 360px');
  await employee.goto(url + '/my-skills');
  const evidence = employee.locator('app-evidence').first();
  await evidence.locator('select').selectOption({ label: 'Java' });
  await evidence.getByLabel('Tên chứng chỉ').fill(certificateTitle);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64');
  await evidence.locator('input[type=file]').setInputFiles({ name: 'cert.png', mimeType: 'image/png', buffer: png });
  await evidence.getByRole('button', { name: 'Tải lên' }).click();
  await evidence.getByText(certificateTitle).waitFor();
  const download = employee.waitForEvent('download');
  await evidence.locator('p').filter({ hasText: certificateTitle }).getByRole('button', { name: 'Tải xuống' }).click();
  assert.match((await download).suggestedFilename(), /^evidence-\d+\.png$/);
  await noOverflow(employee, 'My Skills at 360px');
  await employee.close();
  console.log('PASS browser mobile Employee Skill Gap, Roadmap and progress, certificate upload/download, no page overflow');

  const manager = await login('qa_manager_b', 360);
  await manager.getByRole('heading', {name: 'Tổng quan Manager'}).waitFor();
  await manager.getByRole('link', {name: 'qa_employee', exact: true}).waitFor();
  await noOverflow(manager, 'Manager dashboard at 360px');
  await manager.getByRole('link', {name: 'Quản lý nhân viên'}).click();
  await manager.getByLabel('Kỹ năng chính thức').selectOption({label: 'Java'});
  await manager.getByRole('button', {name: 'Tìm kiếm', exact: true}).click();
  await manager.getByRole('button', {name: 'qa_employee', exact: true}).click();
  await manager.getByRole('heading', {name: 'qa_employee', exact: true}).waitFor();
  await manager.getByRole('heading', {name: 'Skill Gap', exact: true}).waitFor();
  const managerCertificate = manager.getByRole('listitem').filter({hasText: 'QA Java certificate'});
  const managerFile = manager.waitForEvent('download');
  await managerCertificate.getByRole('button', {name: 'Tải tệp'}).click();
  assert.match((await managerFile).suggestedFilename(), /^minh-chung-\d+\.png$/);
  await manager.getByRole('button', {name: positionName, exact: true}).click();
  await manager.getByRole('listitem').filter({hasText: courseName}).waitFor();
  await noOverflow(manager, 'Manager profile at 360px');
  await manager.getByRole('link', {name: 'Phát triển năng lực'}).click();
  await manager.getByRole('heading', {name: 'Nhu cầu đào tạo'}).waitFor();
  await manager.getByRole('cell').filter({hasText: courseName}).first().waitFor();
  await noOverflow(manager, 'Manager development at 360px');
  await manager.getByRole('link', {name: 'Báo cáo năng lực nhân viên'}).click();
  await manager.getByLabel('Vị trí hiện tại hoặc mục tiêu').selectOption({label: positionName});
  await manager.getByRole('button', {name: 'Áp dụng'}).click();
  const managerCsv = manager.waitForEvent('download');
  await manager.getByRole('button', {name: 'Xuất CSV'}).click();
  assert.equal((await managerCsv).suggestedFilename(), 'skillpath-manager.csv');
  await noOverflow(manager, 'Manager reports at 360px');
  console.log('PASS browser Manager mobile dashboard, profile, evidence, Skill Gap, Roadmap, courses and CSV');
} finally {
  if (browser) await browser.close();
  server.closeAllConnections();
  server.close();
}
