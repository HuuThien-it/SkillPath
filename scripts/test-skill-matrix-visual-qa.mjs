import assert from 'node:assert/strict';
import {createServer, request} from 'node:http';
import {mkdir, readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname, resolve, sep} from 'node:path';

const {chromium} = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT);
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const beforeEvidence = process.argv.includes('--before-evidence');
const before = beforeEvidence || process.argv.includes('--before');
const root = resolve(before ? 'backups/matrix-qa/visual-before' : 'frontend/dist/skill-development-web/browser');
const output = resolve('backups/matrix-qa/visual-acceptance', before ? 'before' : 'after');
await mkdir(output, {recursive: true});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path.startsWith('/api/')) {
    const proxy = request({hostname: '127.0.0.1', port: 38131, path: req.url, method: req.method,
      headers: req.headers}, upstream => { res.writeHead(upstream.statusCode, upstream.headers); upstream.pipe(res); });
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
const fixtures = {admin: 'qa_admin', hr: 'mx_hr_mxpass', manager: 'mx_manager_mxpass', employee: 'mx_a_mxpass'};
const filter = '?department=Matrix%20Lab%20mxpass';
const selected = filter + '&skillIds=1,2,3,4,5';
const browser = await chromium.launch({channel: 'msedge', headless: true});

async function login(role) {
  const page = await browser.newPage({viewport: {width: 1440, height: 930}});
  page.setDefaultTimeout(20000);
  await page.goto(url + '/login', {waitUntil: 'domcontentloaded'});
  await page.locator('#login-username').fill(fixtures[role]);
  await page.locator('#login-password').fill(password);
  await page.locator('#login-password').press('Enter');
  await page.waitForURL('**/dashboard');
  return page;
}

async function screen(page, path, heading) {
  await page.goto(url + path, {waitUntil: 'domcontentloaded'});
  await page.getByRole('heading', {name: heading, exact: true}).waitFor();
}
async function snapshot(page, key, widths = [1440, 768, 360], fullPage = true) {
  for (const width of widths) {
    await page.setViewportSize({width, height: 930});
    await page.screenshot({path: resolve(output, key + '-' + width + '.png'), fullPage, animations: 'disabled'});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), key + ' overflows at ' + width);
  }
  await page.setViewportSize({width: 1440, height: 930});
}

async function openGuide(page, expected, scope = page) {
  const trigger = scope.locator('app-skill-taxonomy summary').first();
  assert.equal(await trigger.evaluate(el => el.parentElement.open), false);
  await trigger.focus();
  await page.keyboard.press('Enter');
  await scope.getByText(expected, {exact: true}).waitFor();
  assert.equal(await trigger.evaluate(el => el.parentElement.open), true);
  return trigger;
}
async function waitMatrix(page) {
  await page.getByRole('heading', {name: 'Bao phủ từng kỹ năng'}).waitFor();
}

try {
  const roles = beforeEvidence ? ['hr'] : before ? ['admin', 'employee'] : ['admin', 'hr', 'manager', 'employee'];
  for (const role of roles) {
    const page = await login(role);
    if (beforeEvidence) {
      await screen(page, '/approvals', 'Xác nhận kỹ năng');
      const evidence = page.getByRole('button', {name: 'Xem tệp minh chứng', exact: true}).first();
      await evidence.waitFor();
      await page.setViewportSize({width: 360, height: 930});
      assert.ok(await evidence.evaluate(el => el.getBoundingClientRect().height > 64));
      await snapshot(page, 'approval-evidence-button', [360]);
      await page.close();
      continue;
    }
    if (role === 'employee') {
      await screen(page, '/positions?view=matrix', 'Ma trận năng lực cá nhân');
      await page.getByText('Đáp ứng 50%', {exact: false}).waitFor();
      if (!before) {
        await openGuide(page, 'Nhận biết');
        await snapshot(page, 'employee-personal');
      }
      await screen(page, '/my-skills', 'Kỹ năng của tôi');
      await page.getByRole('table', {name: 'Lịch sử đề xuất kỹ năng'}).waitFor();
      await page.getByText('Lịch sử xét duyệt', {exact: true}).first().click();
      await page.getByText('Minh chứng của đề xuất', {exact: true}).first().click();
      await snapshot(page, 'employee-history-evidence', [1440, 360]);
      await page.close();
      console.log('PASS visual audit', role);
      continue;
    }
    await screen(page, '/skill-matrix' + filter, 'Ma trận kỹ năng');
    await waitMatrix(page);
    if (before) {
      await page.locator('.sp-metric dd').filter({hasText: /^0 \/ 0/}).waitFor();
      await snapshot(page, 'admin-unselected', [1440, 360]);
      await openGuide(page, '1/5 · C?p 1');
      assert.equal(await page.getByText('Chưa có mô tả.', {exact: true}).count(), 5);
      await snapshot(page, 'admin-guide', [1440, 360]);
      await screen(page, '/skill-matrix' + selected, 'Ma trận kỹ năng');
      await waitMatrix(page);
      await snapshot(page, 'admin-analysis', [1440, 360]);
      await page.close();
      continue;
    }
    await page.locator('.sp-metric dd').filter({hasText: /^Chưa chọn phạm vi/}).waitFor();
    assert.equal(await page.locator('.sp-metric dd').filter({hasText: /^0 \/ 0/}).count(), 0);
    if (role === 'admin') await snapshot(page, 'admin-unselected', [1440, 360]);
    const guide = await openGuide(page, 'Nhận biết');
    assert.equal(await page.locator('.guide-list li').count(), 5);
    for (const label of ['Nhận biết', 'Cơ bản', 'Thành thạo', 'Nâng cao QA', 'Chuyên gia']) {
      await page.locator('.guide-list').getByText(label, {exact: true}).waitFor();
    }
    await page.locator('.guide-list').getByText('Mô tả riêng của HR.', {exact: true}).waitFor();
    await page.getByText('Hiểu khái niệm cơ bản, cần được hướng dẫn.', {exact: true}).waitFor();
    assert.equal(await page.locator('.guide-list').getByText(/C\?p/).count(), 0);
    assert.equal(await guide.evaluate(el => getComputedStyle(el).listStyleType), 'none');
    if (role === 'admin') await snapshot(page, 'admin-guide', [1440, 360]);
    await guide.focus();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('app-skill-taxonomy details').open);
    await screen(page, '/skill-matrix' + selected, 'Ma trận kỹ năng');
    await waitMatrix(page);
    await page.getByRole('heading', {name: 'Phân bố rủi ro'}).waitFor();
    await page.getByText('kỹ năng không có người đạt', {exact: false}).first().waitFor();
    await page.getByText('kỹ năng chỉ có một người đạt', {exact: false}).first().waitFor();
    assert.ok(await page.locator('sp-coverage-bar .track').count() >= 6);
    if (role === 'admin') {
      const java = page.getByRole('row').filter({hasText: 'Java · JAVA'}).first();
      const segments = await java.locator('.track').evaluate(track =>
        Array.from(track.children).slice(0, 3).map(segment => segment.getBoundingClientRect().width / track.clientWidth));
      assert.ok(segments.every(ratio => Math.abs(ratio - 1 / 3) < 0.02), 'Java has one employee in each segment');
    }
    if (role !== 'manager') await page.getByText(/\d,\d{1,2}%/).first().waitFor();
    await snapshot(page, role + '-analysis');
    if (role === 'admin') {
      await screen(page, '/skill-matrix?department=NoMatchingDepartment&skillIds=1', 'Ma trận kỹ năng');
      await page.getByText('Chưa đủ dữ liệu để phân tích rủi ro.').waitFor();
      await snapshot(page, 'admin-insufficient', [1440]);
      await screen(page, '/skill-matrix' + filter + '&skillIds=1&threshold=1', 'Ma trận kỹ năng');
      await page.locator('.sp-metric dd').filter({hasText: /^Không có cảnh báo/}).waitFor();
      await snapshot(page, 'admin-no-risk', [1440]);
      let release;
      const waitForFailure = new Promise(resolveRequest => { release = resolveRequest; });
      await page.route(target => target.pathname === '/api/skill-matrix', async route => {
        await waitForFailure;
        await route.fulfill({status: 503, json: {detail: 'QA: API ma trận tạm thời gián đoạn.'}});
      });
      await screen(page, '/skill-matrix' + filter, 'Ma trận kỹ năng');
      try {
        await page.getByText('Đang tải ma trận…').waitFor();
        await snapshot(page, 'admin-loading', [360]);
      } finally {
        release();
      }
      await page.getByRole('alert').filter({hasText: 'QA: API ma trận tạm thời gián đoạn.'}).waitFor();
      await snapshot(page, 'admin-error', [360]);
    }
    if (role === 'hr') {
      await screen(page, '/people-search', 'Tìm kiếm nhân sự');
      await page.getByRole('button', {name: 'Tìm kiếm', exact: true}).click();
      await page.getByRole('heading', {name: 'Kết quả'}).waitFor();
      await snapshot(page, 'people-search', [1440, 768, 360]);
      await screen(page, '/assessment-cycles', 'Chu kỳ đánh giá');
      await page.getByRole('region', {name: 'Bảng chu kỳ'}).waitFor();
      await snapshot(page, 'assessment-cycles', [1440, 768, 360]);
      await screen(page, '/skills', 'Danh mục kỹ năng');
      await openGuide(page, 'Nhãn cấp 1');
      assert.equal(await page.getByLabel('Nhãn cấp 1', {exact: true}).inputValue(), 'Nhận biết');
      await snapshot(page, 'taxonomy-edit', [1440, 768, 360]);
      await screen(page, '/approvals', 'Xác nhận kỹ năng');
      const attachment = page.getByRole('button', {name: 'Xem tệp minh chứng', exact: true}).first();
      await attachment.waitFor();
      await page.setViewportSize({width: 360, height: 930});
      assert.ok(await attachment.evaluate(el => el.getBoundingClientRect().height <= 48));
      await snapshot(page, 'approval-evidence-button', [360]);
      const evidence = page.getByRole('button', {name: 'Yêu cầu bổ sung', exact: true}).first();
      await evidence.click();
      const dialog = page.getByRole('dialog', {name: 'Yêu cầu bổ sung minh chứng'});
      await dialog.waitFor();
      await snapshot(page, 'evidence-request', [1440, 768, 360], false);
      await page.keyboard.press('Escape');
      await dialog.waitFor({state: 'hidden'});
      assert.ok(await evidence.evaluate(el => document.activeElement === el));
    }
    if (role === 'manager') {
      await screen(page, '/approvals', 'Đánh giá kỹ năng nhân viên');
      await page.getByRole('button', {name: 'Duyệt', exact: true}).first().click();
      const dialog = page.getByRole('dialog', {name: 'Duyệt đánh giá kỹ năng'});
      await openGuide(page, 'Nhận biết', dialog);
      await snapshot(page, 'approval-guide', [1440, 360], false);
    }
    await page.close();
    console.log('PASS visual audit', role);
  }
  console.log(before ? 'PASS reproduced baseline visual findings' : 'PASS Edge visual acceptance');
} finally {
  await browser.close();
  server.closeAllConnections();
  await new Promise(done => server.close(done));
}
