import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.SKILLPATH_QA_PLAYWRIGHT || 'playwright');
const dist = resolve('frontend/dist/skill-development-web/browser');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname.startsWith('/api/')) return res.writeHead(404).end();
  const file = resolve(dist, '.' + (extname(pathname) ? pathname : '/index.html'));
  if (!file.startsWith(dist + sep)) return res.writeHead(404).end();
  try {
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(content);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const email = 'employee@example.test';
const password = 'New-Qa-Password2!';
const user = { id: 1, username: 'qa_employee', fullName: 'QA Employee', role: 'EMPLOYEE' };

let browser;
try {
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  let verified = 0;
  let lastVerify;
  let reset;
  let login;
  const errors = [
    { status: 422, message: 'Bạn đã nhập sai mã OTP' },
    { status: 400, message: 'Mã OTP không tồn tại hoặc đã hết hạn. Hãy yêu cầu mã mới.' },
    { status: 429, message: 'Đã nhập sai OTP 5 lần. Hãy yêu cầu mã mới sau thời gian chờ.' }
  ];
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/api/')) return route.continue();
    const reply = (json, status = 200) => route.fulfill({ status, json });
    switch (url.pathname) {
      case '/api/auth/google/config': return reply({ enabled: false });
      case '/api/auth/password/forgot':
        return reply({ message: 'Nếu email đủ điều kiện, SkillPath sẽ gửi mã OTP.' });
      case '/api/auth/password/verify': {
        lastVerify = route.request().postDataJSON();
        const error = errors[verified++];
        return error ? reply({ message: error.message }, error.status)
          : reply({ resetToken: 'qa-fixture-reset-token' });
      }
      case '/api/auth/password/reset':
        reset = route.request().postDataJSON();
        return reply({});
      case '/api/auth/login':
        login = route.request().postDataJSON();
        return reply({ token: 'qa-fixture-session', tokenType: 'Bearer', user });
      case '/api/auth/me': return reply(user);
      default: return reply([]);
    }
  });

  await page.goto(origin + '/login');
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
  const emailInput = page.locator('#fp-email');
  await emailInput.fill('not-an-email');
  await page.getByRole('button', { name: 'Gửi mã OTP', exact: true }).click();
  await page.getByRole('alert').getByText('Nhập địa chỉ email hợp lệ', { exact: false }).waitFor();
  await emailInput.fill(email);
  await page.getByRole('button', { name: 'Gửi mã OTP', exact: true }).click();

  const otp = page.locator('#fp-otp');
  const confirm = page.getByRole('button', { name: 'Xác nhận OTP' });
  await otp.fill('012345');
  assert.equal(await confirm.isEnabled(), true);

  await otp.evaluate(field => {
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    field.value = '０１２ ３-á４５';
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  await page.waitForFunction(() => document.querySelector('#fp-otp').form.querySelector('[type=submit]').disabled);
  assert.equal(await otp.inputValue(), '０１２ ３-á４５');
  await otp.evaluate(field => field.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  assert.equal(verified, 0);
  await otp.evaluate(field => field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
  assert.equal(await otp.inputValue(), '012345');

  for (const error of errors) {
    await confirm.click();
    await page.getByRole('alert').getByText(error.message, { exact: true }).waitFor();
    if (error.status === 422) {
      await otp.fill('012344');
      await page.getByRole('alert').waitFor({ state: 'hidden' });
      await otp.fill('012345');
    }
  }
  await page.getByRole('button', { name: 'Gửi lại mã OTP' }).click();
  await page.waitForFunction(() => document.querySelector('#fp-otp').value === '');
  await otp.evaluate(field => {
    field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    field.value = '012345';
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
  });
  await confirm.click();
  await page.locator('#fp-new-password').fill(password);
  await page.locator('#fp-confirm-password').fill(password);
  await page.getByRole('button', { name: 'Lưu mật khẩu mới' }).click();
  await page.getByRole('link', { name: 'Về trang đăng nhập' }).click();
  await page.locator('#login-username').fill(user.username);
  await page.locator('#login-password').fill(password);
  await page.locator('#login-password').press('Enter');
  await page.waitForURL('**/dashboard');

  assert.ok(lastVerify?.email === email && lastVerify?.otp === '012345');
  assert.ok(reset?.email === email && reset?.resetToken === 'qa-fixture-reset-token' && reset?.newPassword === password);
  assert.ok(login?.username === user.username && login?.password === password);
  console.log('PASS browser: email validation, simulated IME composition, OTP errors, resend, reset and login with API fixtures');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
