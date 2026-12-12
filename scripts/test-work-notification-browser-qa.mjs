import assert from 'node:assert/strict';
import {readFile, mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join, resolve} from 'node:path';

const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const target = resolve('backend/target');
const fixture = JSON.parse(await readFile(process.env.SKILLPATH_WORK_QA_FIXTURE ?? join(target, 'work-qa-fixture.json'), 'utf8'));
const origin = process.env.SKILLPATH_WORK_QA_UI ?? 'http://127.0.0.1:14210';
assert.equal(new URL(origin).hostname, '127.0.0.1');
const playwright = process.env.SKILLPATH_QA_PLAYWRIGHT ?? join(target, 'browser-tools/node_modules/playwright-core');
const {chromium} = createRequire(import.meta.url)(playwright);
const output = process.env.SKILLPATH_WORK_QA_SCREENSHOTS ?? join(target, 'work-v321-evidence');
await mkdir(output, {recursive: true});
const browser = await chromium.launch({channel: 'msedge', headless: true});
const failures = [];
const screenshots = [];
const common = [['/work-center', 'Trung tâm công việc', 'work'], ['/notifications', 'Thông báo', 'notifications']];
const extra = {
  admin: [['/skill-matrix', 'Ma trận kỹ năng', 'matrix']],
  hr: [['/staffing/proposals', 'Đề xuất nhân sự', 'proposals'],
       ['/staffing/assignments', 'Phân công nhân sự', 'assignments'],
       ['/skill-matrix', 'Ma trận kỹ năng', 'matrix']],
  manager: [['/staffing/my-proposals', 'Đề xuất của tôi', 'proposals'],
            ['/staffing/assignments', 'Phân công nhân sự', 'assignments'],
            ['/skill-matrix', 'Ma trận kỹ năng', 'matrix']],
  employee: [['/staffing/me', 'Phân công của tôi', 'assignments'],
             ['/assessment-cycles/mine', 'Chu kỳ đánh giá của tôi', 'assessment']]
};

async function screenshot(page, name) {
  await page.screenshot({path: join(output, name + '.png'), fullPage: true});
  screenshots.push(name);
}

async function verifyBounds(page) {
  const {scroll, width} = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth
  }));
  assert.ok(scroll <= width + 2, 'Page overflow: ' + scroll + '/' + width + ' at ' + page.url());
}

try {
  for (const role of Object.keys(extra)) {
    for (const width of [1440, 768, 360]) {
      const context = await browser.newContext({viewport: {width, height: width === 360 ? 800 : 960}, locale: 'vi-VN'});
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => failures.push(role + '/' + width + ': ' + error.message));
      try {
        await page.goto(origin + '/login');
        await page.getByLabel('Tên đăng nhập', {exact: true}).fill(fixture[role]);
        await page.getByLabel('Mật khẩu', {exact: true}).fill(password);
        await page.getByRole('button', {name: 'Đăng nhập', exact: true}).click();
        await page.waitForURL(url => !url.pathname.endsWith('/login'));
        for (const [route, heading, key] of [...common, ...extra[role]]) {
          await page.goto(origin + route);
          await page.getByRole('heading', {name: heading, exact: true, level: 1}).waitFor();
          if (key === 'work') await page.getByText(/^\d+ công việc$/).waitFor();
          if (key === 'notifications') await page.getByText(/^\d+ thông báo$/).waitFor();
          if (key === 'proposals' || key === 'assignments') await page.getByText(/^\d+ kết quả$/).waitFor();
          if (key === 'assessment') await page.getByText('Chưa có đánh giá', {exact: true}).first().waitFor();
          if (key === 'matrix') {
            await page.locator('input[list="matrix-departments"]').waitFor();
            await page.locator('input[list="matrix-positions"]').waitFor();
            await page.getByText('Rủi ro bao phủ', {exact: true}).waitFor();
          }
          if (key === 'assignments' && role !== 'employee') {
            const input = page.getByRole('searchbox', {name: 'Tìm nhân viên'});
            await input.fill('quyen');
            await page.getByRole('heading', {name: /Nguyễn Thị Quyên/}).first().waitFor();
            await page.getByText('Bộ lọc nâng cao', {exact: true}).click();
            await page.getByRole('combobox', {name: 'Trạng thái', exact: true}).selectOption('ACTIVE');
            await page.getByRole('button', {name: 'Áp dụng bộ lọc'}).click();
            await page.getByRole('heading', {name: /Nguyễn Thị Quyên/}).first().waitFor();
          }
          await verifyBounds(page);
          await screenshot(page, role + '-' + width + '-' + key);
          if (key === 'notifications' && role === 'employee') {
            const notice = page.locator('article').filter({has: page.getByRole('heading', {name: 'Có phân công nhân sự mới'})});
            await notice.getByRole('button', {name: 'Mở chi tiết'}).click();
            await page.waitForURL(url => url.pathname === '/staffing/me' && url.searchParams.has('assignmentId'));
            await page.getByRole('heading', {name: 'Phân công của tôi', exact: true, level: 1}).waitFor();
          }
        }
        await page.goto(origin + '/work-center');
        const bell = page.locator('sp-notification-bell summary');
        const recent = page.waitForResponse(response => response.url().includes('/api/notifications?') &&
          new URL(response.url()).searchParams.get('size') === '5');
        await bell.click();
        assert.equal((await recent).status(), 200);
        await page.locator('sp-notification-bell section[aria-busy="false"]').waitFor();
        await page.getByRole('link', {name: 'Xem tất cả'}).waitFor();
        if (role === 'employee') await page.getByText('Có phân công nhân sự mới', {exact: true}).waitFor();
        await screenshot(page, role + '-' + width + '-bell');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('sp-notification-bell details').evaluate(node => node.open), false);
        assert.equal(await bell.evaluate(node => node === document.activeElement), true);
        if (width < 801) {
          await page.getByRole('button', {name: 'Mở điều hướng'}).click();
          const closeButton = page.getByRole('button', {name: 'Đóng điều hướng'});
          await closeButton.waitFor();
          await screenshot(page, role + '-' + width + '-sidebar');
          await page.keyboard.press('Escape');
          await closeButton.waitFor({state: 'hidden'});
        }
      } catch (error) {
        failures.push(role + '/' + width + ': ' + error.message);
      } finally {
        await context.close();
      }
    }
  }
  const raw = await readFile(process.env.SKILLPATH_WORK_QA_EMAIL ?? join(target, 'work-qa-email.eml'), 'utf8');
  const part = raw.split(/Content-Type: text\/html[^\r\n]*\r\n[^]*?\r\n\r\n/i)[1];
  assert.ok(part, 'Missing SMTP capture MIME part');
  const escaped = part.split(/\r\n--/)[0].replace(/=\r\n/g, '');
  const bytes = Buffer.from(escaped.replace(/=([A-F\d]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1');
  const rendered = bytes.toString('utf8');
  const preview = await browser.newPage({viewport: {width: 768, height: 800}});
  await preview.setContent(rendered);
  await preview.getByRole('heading', {name: 'Có phân công nhân sự mới'}).waitFor();
  await preview.getByRole('link', {name: 'Mở SkillPath'}).waitFor();
  await screenshot(preview, 'email-preview');
  await preview.close();
} finally {
  await browser.close();
}
console.log(JSON.stringify({screenshots: screenshots.length, output, failures}, null, 2));
assert.deepEqual(failures, []);
