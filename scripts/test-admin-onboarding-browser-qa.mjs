import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';

const root = resolve('backend/target');
const origin = process.env.SKILLPATH_ONBOARDING_QA_WEB ?? 'http://127.0.0.1:14211';
assert.ok(['http://127.0.0.1:14211', 'http://127.0.0.1:14213'].includes(origin));
const auditRoot = origin.endsWith(':14213') ? join(root,'full-system-audit') : root;
const fixture = JSON.parse(await readFile(join(auditRoot,'admin-onboarding-qa.json'),'utf8'));
const password = process.env.SKILLPATH_QA_ADMIN_PASSWORD;
assert.ok(password);
const {chromium} = createRequire(import.meta.url)(join(root,'browser-tools/node_modules/playwright-core'));
const reports = join(auditRoot,'admin-onboarding-evidence');
await mkdir(reports,{recursive:true});
const browser = await chromium.launch({channel:'msedge',headless:true});
try {
  for (const width of [1440,768,360]) {
    const page = await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
    const shot = async name => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 2, 'Horizontal page overflow: ' + page.url());
      await page.screenshot({path:join(reports,width + '-' + name + '.png'),fullPage:true});
    };
    try {
      await page.goto(origin + '/login');
      await page.getByLabel('Tên đăng nhập',{exact:true}).fill(fixture.adminUsername);
      await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL(url => url.pathname !== '/login');
      await page.goto(origin + '/admin/manager-assignments');
      const picker = page.getByRole('combobox',{name:'Nhân viên',exact:true});
      await picker.fill('Tan ' + fixture.tag);
      const options = page.getByRole('option').filter({hasText:fixture.employee.fullName});
      await options.first().waitFor();
      assert.equal(await options.count(),2);
      assert.equal(await page.getByRole('heading',{name:fixture.employee.fullName,exact:true}).count(),0);
      await shot('duplicate-matches');
      await picker.press('ArrowDown');
      await picker.and(page.locator('[aria-activedescendant]')).waitFor();
      await picker.press('Escape');
      await picker.and(page.locator('[aria-expanded="false"]')).waitFor();
      assert.equal(await picker.evaluate(node => node === document.activeElement),true);
      await picker.fill(fixture.duplicate.username);
      await page.getByRole('option').filter({hasText:fixture.duplicate.username}).waitFor();
      await picker.press('ArrowDown');
      await picker.press('Enter');
      await page.waitForURL(url => url.searchParams.get('employeeId') === String(fixture.duplicate.id));
      await page.getByText('Chưa hoàn tất phân công quản lý',{exact:true}).waitFor();
      await page.getByRole('button',{name:'Xóa lựa chọn'}).click();
      await page.waitForURL(url => !url.searchParams.has('employeeId'));
      await picker.fill(fixture.quyen.username);
      await page.getByRole('option').filter({hasText:fixture.quyen.username}).waitFor();
      await page.getByRole('heading',{name:'Phân công Manager',exact:true}).click();
      await picker.and(page.locator('[aria-expanded="false"]')).waitFor();

      await page.goto(origin + '/work-center');
      await page.getByRole('searchbox',{name:'Tìm nhân viên cần tiếp nhận'}).fill(fixture.duplicate.username);
      await page.getByRole('button',{name:'Tìm nhân viên',exact:true}).click();
      const task = page.locator('article').filter({hasText:fixture.duplicate.username});
      await task.getByText(/Chưa xếp phòng · Chưa có Manager hợp lệ/).waitFor();
      await shot('work-center');
      await task.getByRole('link',{name:'Mở nghiệp vụ'}).click();
      await page.waitForURL(url => url.searchParams.get('employeeId') === String(fixture.duplicate.id));

      await page.goto(origin + '/admin/users');
      await page.getByRole('button',{name:'Tạo tài khoản',exact:true}).click();
      const form = page.locator('form.admin-editor');
      await form.locator('[name="username"]').fill('onb_edge_' + width + '_' + Date.now().toString(36));
      await form.locator('[name="fullName"]').fill('Nhân viên Edge ' + width);
      await form.locator('[name="password"]').fill(password);
      await form.getByRole('button',{name:'Lưu tài khoản'}).click();
      const next = page.getByRole('link',{name:'Tiếp tục xếp phòng và phân công'});
      await next.waitFor();
      await shot('after-create');
      await next.click();
      await page.getByRole('heading',{name:'Nhân viên Edge ' + width,exact:true}).waitFor();
      await page.getByRole('combobox',{name:'Phòng ban',exact:true}).selectOption({label:fixture.empty.name});
      await page.getByRole('button',{name:'Xếp phòng',exact:true}).click();
      await page.getByRole('button',{name:'Xác nhận xếp phòng',exact:true}).click();
      await page.getByText('Phòng ban này chưa có Manager hoạt động.',{exact:true}).waitFor();
      await page.getByRole('link',{name:'Quản lý tài khoản',exact:true}).last().waitFor();
      await shot('no-eligible-manager');

      await page.goto(origin + '/admin/departments');
      const department = page.getByRole('row').filter({hasText:fixture.department.code});
      await department.getByRole('button',{name:'Xem chi tiết'}).click();
      const members = page.getByRole('combobox',{name:'Thêm hoặc chuyển thành viên vào phòng ban'});
      await members.fill('quyen ' + fixture.tag);
      await page.getByRole('option').filter({hasText:fixture.quyen.username}).waitFor();
      await shot('department-combobox');
      await members.press('Escape');
      console.log('PASS Edge ' + width + 'px');
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
