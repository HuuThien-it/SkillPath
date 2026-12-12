import assert from 'node:assert/strict';
import {createServer, request} from 'node:http';
import {mkdir, readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname, resolve, sep} from 'node:path';

const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password, 'Use the isolated Staffing QA instance');
assert.ok(process.env.SKILLPATH_QA_PLAYWRIGHT, 'Set the path to the isolated Playwright package');
const {chromium} = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT);
const fixtures = JSON.parse(await readFile(process.env.SKILLPATH_QA_FIXTURE_FILE, 'utf8'));
const root = resolve('frontend/dist/skill-development-web/browser');
const output = resolve('backups/staffing-qa/screenshots');
await mkdir(output, {recursive: true});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path.startsWith('/api/')) {
    const proxy = request({hostname: '127.0.0.1', port: 38132, path: req.url, method: req.method, headers: req.headers},
      upstream => { res.writeHead(upstream.statusCode, upstream.headers); upstream.pipe(res); });
    proxy.on('error', () => res.writeHead(502).end());
    req.pipe(proxy);
    return;
  }
  const file = resolve(root, '.' + (extname(path) ? path : '/index.html'));
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    res.writeHead(200, {'Content-Type': mime[extname(file)] ?? 'application/octet-stream'}).end(await readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404).end(); }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({channel: 'msedge', headless: true});
const errors = [];
const project = '/staffing/projects/' + fixtures.project;
const widths = [1440, 768, 360];

async function login(username) {
  const page = await browser.newPage({viewport: {width: 1440, height: 950}});
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.goto(url + '/login', {waitUntil: 'domcontentloaded'});
  await page.locator('#login-username').fill(username);
  await page.locator('#login-password').fill(password);
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(/\/(admin\/)?dashboard$/);
  return page;
}
async function screen(page, path, title) {
  await page.goto(url + path, {waitUntil: 'domcontentloaded'});
  await page.getByRole('heading', {name: title, exact: typeof title === 'string'}).first().waitFor();
}
async function capture(page, name) {
  for (const width of widths) {
    await page.setViewportSize({width, height: 950});
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflow at ' + width);
    const visible = page.locator('dialog[open]');
    if (await visible.count()) {
      const bounds = await visible.first().boundingBox();
      assert.ok(bounds.width <= width && bounds.x >= 0, name + ' dialog escaped viewport at ' + width);
    }
    const dialogOpen = await visible.count() > 0;
    if (!dialogOpen) await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({path: resolve(output, name + '-' + width + '.png'), fullPage: !dialogOpen, animations: 'disabled'});
  }
  await page.setViewportSize({width: 1440, height: 950});
}
async function mobileNav(page, link) {
  await page.setViewportSize({width: 360, height: 950});
  await page.getByRole('button', {name: 'Mở điều hướng'}).click();
  const drawer = page.getByRole('dialog', {name: 'Điều hướng SkillPath'});
  await drawer.getByRole('link', {name: link, exact: true}).waitFor();
  assert.ok(await drawer.getByRole('link', {name: link, exact: true}).locator('svg use').count());
  await page.keyboard.press('Escape');
  await drawer.waitFor({state: 'hidden'});
  assert.equal(await page.getByRole('button', {name: 'Mở điều hướng'}).evaluate(el => el === document.activeElement), true);
  await page.setViewportSize({width: 1440, height: 950});
}
async function candidates(page) {
  await page.getByRole('button', {name: 'Ứng viên', exact: true}).click();
  await page.getByLabel('Vai trò dự án').selectOption({label: 'Backend Developer · 2/3 suất'});
  await page.getByLabel('Tên ứng viên').fill(fixtures.tag);
  await page.getByRole('button', {name: 'Lọc ứng viên'}).click();
  const card = page.locator('article').filter({hasText: 'QA An Nguyễn ' + fixtures.tag});
  await card.getByText('100% phù hợp', {exact: true}).waitFor();
  await card.getByText('Chi tiết kỹ năng và kinh nghiệm').click();
  await card.getByText(/Cấp 5 · Đạt/).waitFor();
}

try {
  const admin = await login('qa_admin');
  await screen(admin, '/staffing/dashboard', 'Tổng quan staffing');
  await mobileNav(admin, 'Tổng quan staffing');
  await admin.getByRole('heading', {name: 'Dự án thiếu nhân sự'}).waitFor();
  assert.equal(await admin.getByRole('heading', {name: 'Phân bổ cao hôm nay'}).count(), 0);
  await capture(admin, 'admin-dashboard');
  await admin.close();

  const hr = await login(fixtures.hr);
  await screen(hr, '/staffing/projects', 'Dự án nội bộ');
  await mobileNav(hr, 'Dự án nội bộ');
  await hr.getByLabel('Tên hoặc mã dự án').fill(fixtures.tag);
  await hr.getByRole('button', {name: 'Lọc', exact: true}).click();
  await hr.getByRole('link', {name: new RegExp('Atlas.*' + fixtures.tag)}).waitFor();
  await hr.getByText('1/1 suất đã phân công', {exact: true}).first().waitFor();
  await capture(hr, 'hr-projects');
  await hr.getByRole('button', {name: 'Tạo dự án'}).click();
  await hr.getByRole('dialog', {name: 'Tạo dự án'}).waitFor();
  await capture(hr, 'hr-project-editor');
  await hr.keyboard.press('Escape');
  await hr.getByRole('dialog', {name: 'Tạo dự án'}).waitFor({state: 'hidden'});
  assert.ok(await hr.getByRole('button', {name: 'Tạo dự án'}).evaluate(el => document.activeElement === el));

  await screen(hr, project, /Atlas · Cổng dịch vụ nội bộ/);
  await hr.getByRole('button', {name: 'Nhu cầu nhân sự', exact: true}).click();
  await hr.getByRole('heading', {name: 'Backend Developer'}).waitFor();
  await capture(hr, 'hr-role-requirements');
  await hr.getByRole('button', {name: 'Thêm vai trò'}).click();
  const roleEditor = hr.getByRole('dialog', {name: 'Thêm vai trò'});
  await roleEditor.getByLabel('Sao chép từ khung vị trí').waitFor();
  await roleEditor.getByRole('button', {name: 'Thêm kỹ năng'}).click();
  await capture(hr, 'hr-role-editor');
  await hr.keyboard.press('Escape');
  await roleEditor.waitFor({state: 'hidden'});
  await candidates(hr);
  await hr.getByText('50% phù hợp', {exact: true}).first().waitFor();
  await capture(hr, 'hr-candidates');
  const charlie = hr.locator('article').filter({hasText: 'QA Chi Lê ' + fixtures.tag});
  await charlie.getByRole('button', {name: 'Phân công', exact: true}).click();
  const confirm = hr.getByRole('dialog', {name: 'Xác nhận phân công'});
  await confirm.getByLabel('Lý do ngoại lệ (bắt buộc)').waitFor();
  assert.equal(await confirm.getByRole('button', {name: 'Xác nhận phân công'}).isEnabled(), false);
  await capture(hr, 'hr-assignment-modal');
  await hr.keyboard.press('Escape');
  await confirm.waitFor({state: 'hidden'});
  await hr.getByRole('button', {name: 'Phân công', exact: true}).first().click();
  await hr.getByRole('heading', {name: 'QA An Nguyễn ' + fixtures.tag}).waitFor();
  await capture(hr, 'hr-assignments');
  await hr.getByRole('button', {name: 'Lịch sử', exact: true}).click();
  await hr.getByRole('table').getByText('Hoàn thành', {exact: false}).first().waitFor();
  await capture(hr, 'hr-history');
  await screen(hr, '/staffing/dashboard', 'Tổng quan staffing');
  await hr.getByRole('heading', {name: 'Phân bổ cao hôm nay'}).waitFor();
  await capture(hr, 'hr-dashboard');
  await screen(hr, '/staffing/projects', 'Dự án nội bộ');
  await hr.getByLabel('Tên hoặc mã dự án').fill(fixtures.tag);
  await hr.getByRole('button', {name: 'Lọc', exact: true}).click();
  await hr.getByRole('link', {name: new RegExp('Orbit.*' + fixtures.tag)}).click();
  await hr.getByRole('button', {name: 'Ứng viên', exact: true}).click();
  const select = hr.getByLabel('Vai trò dự án');
  const roleOption = await select.locator('option').filter({hasText: 'Đồng thời B'}).getAttribute('value');
  await select.selectOption(roleOption);
  await hr.getByLabel('Tên ứng viên').fill(fixtures.tag);
  await hr.getByRole('button', {name: 'Lọc ứng viên'}).click();
  await hr.locator('article').filter({hasText: 'QA An Nguyễn ' + fixtures.tag})
    .getByRole('button', {name: 'Phân công', exact: true}).click();
  const conflicting = hr.getByRole('dialog', {name: 'Xác nhận phân công'});
  await conflicting.getByRole('button', {name: 'Xác nhận phân công'}).click();
  await conflicting.getByRole('alert').getByText(/vượt 100%/).waitFor();
  await capture(hr, 'hr-overlap-conflict');
  await conflicting.getByRole('button', {name: 'Đóng'}).click();
  await hr.close();

  const manager = await login(fixtures.manager);
  await screen(manager, project, /Atlas · Cổng dịch vụ nội bộ/);
  await mobileNav(manager, 'Phân công nhân sự');
  await candidates(manager);
  assert.equal(await manager.getByText('QA Chi Lê ' + fixtures.tag, {exact: true}).count(), 0);
  assert.equal(await manager.getByRole('button', {name: 'Thêm shortlist'}).count(), 0);
  assert.equal(await manager.locator('article').filter({hasText: 'QA An Nguyễn ' + fixtures.tag})
    .getByRole('button', {name: 'Đề xuất cho HR'}).count(), 0);
  await manager.getByRole('button', {name: 'Đề xuất cho HR'}).first().waitFor();
  await capture(manager, 'manager-candidates');
  await screen(manager, '/staffing/assignments', 'Phân công nhân sự');
  await manager.getByRole('heading', {name: 'QA An Nguyễn ' + fixtures.tag}).first().waitFor();
  await capture(manager, 'manager-assignments');
  await manager.close();

  const employee = await login(fixtures.employee);
  await screen(employee, project, /Atlas · Cổng dịch vụ nội bộ/);
  await mobileNav(employee, 'Phân công của tôi');
  await employee.getByRole('button', {name: 'Mức phù hợp của tôi', exact: true}).click();
  await employee.getByRole('link', {name: 'Mở Skill Gap'}).waitFor();
  await employee.getByText('100%', {exact: true}).waitFor();
  await capture(employee, 'employee-match');
  await screen(employee, '/staffing/me', 'Phân công của tôi');
  await employee.getByRole('heading', {name: /Atlas · Cổng dịch vụ nội bộ/}).waitFor();
  await capture(employee, 'employee-assignments');
  await employee.close();

  const historyEmployee = await login(fixtures.historyEmployee);
  await screen(historyEmployee, '/projects', 'Lịch sử dự án');
  const recorded = historyEmployee.locator('article').filter({hasText: 'Tham gia dự án nội bộ · SkillPath ghi nhận'}).first();
  await recorded.waitFor();
  assert.equal(await recorded.getByRole('button', {name: 'Sửa', exact: true}).count(), 0);
  await capture(historyEmployee, 'employee-project-history');
  await historyEmployee.close();

  assert.deepEqual(errors, []);
  console.log('PASS Edge: four roles, 1440 / 768 / 360 px, dashboard, matching, controls, dialog/focus, history and scope.');
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
