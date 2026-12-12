import assert from 'node:assert/strict';
import {join} from 'node:path';

export async function verifyReleaseBrowser(browser,base,password,fixture,output,results) {
  for (const width of [1440,768,360]) {
    const cases=[
      ['ADMIN','/admin/users',fixture.admin,async page=>{
        const input=page.getByRole('searchbox',{name:'Tìm theo tên đăng nhập hoặc họ tên'});
        await keyboardSearch(input,'dang tan');
        await page.getByRole('cell',{name:fixture.employee,exact:true}).waitFor();
        await keyboardSearch(input,fixture.employee);
        await page.getByRole('cell',{name:fixture.employee,exact:true}).waitFor();
      }],
      ...['MANAGER','HR'].map(role=>[role,'/approvals',fixture[role.toLowerCase()],async page=>{
        const input=page.getByRole('searchbox',{name:'Tên hoặc tên đăng nhập nhân viên'});
        await keyboardSearch(input,fixture.employee);
        await page.getByRole('cell').filter({hasText:fixture.fullName}).waitFor();
      }]),
      ['HR','/staffing/proposals?proposalId='+fixture.proposal,fixture.hr,async page=>{
        const history=page.getByRole('button',{name:'Lịch sử',exact:true});
        await history.focus();
        await history.press('Enter');
        await page.getByText(/Hệ thống.*Tài khoản nhân viên không còn hiệu lực/).waitFor();
      }],
      ['HR','/work-center',fixture.hr,async page=>{
        const alert=page.locator('article').filter({hasText:'Xem phân công của tài khoản đang khóa'});
        const link=alert.getByRole('link',{name:'Mở nghiệp vụ'});
        await link.waitFor();
        await link.focus();
        await link.press('Enter');
        await page.waitForURL(url=>url.pathname==='/staffing/assignments'&&url.searchParams.get('assignmentId')===String(fixture.assignment));
      }]
    ];
    for (const [role,path,username,check] of cases) {
      const page=await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
      try {
        await page.goto(base+'/login');
        await page.getByLabel('Tên đăng nhập',{exact:true}).fill(username);
        await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL(url=>url.pathname!=='/login');
        await page.goto(base+path);
        await check(page);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=2,'Unexpected page overflow: '+overflow);
        await page.screenshot({path:join(output,role+'-'+width+'-'+path.slice(1).replace(/[^\w-]+/g,'-')+'.png'),fullPage:true});
        results.push({role,width,path,state:'PASS'});
      } catch (error) {
        results.push({role,width,path,state:'FAIL',error:String(error.message)});
      } finally { await page.close(); }
    }
  }
}

async function keyboardSearch(input,term) {
  await input.fill(term);
  assert.equal(await input.evaluate(element=>element===document.activeElement),true);
  const button=input.locator('xpath=ancestor::form').getByRole('button',{name:/^(Tìm kiếm|Áp dụng)$/});
  await button.and(input.page().locator(':enabled')).waitFor();
  const response=input.page().waitForResponse(result=>{
    const url=new URL(result.url());
    return url.pathname.startsWith('/api/') && (url.searchParams.get('q')===term||url.searchParams.get('employee')===term);
  });
  await input.press('Enter');
  assert.equal((await response).status(),200);
}
