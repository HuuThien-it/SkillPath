import assert from 'node:assert/strict';
import {join} from 'node:path';

export async function verifyPr17Browser(browser,base,password,fixture,output,results,before) {
  for (const width of before?[1440]:[1440,768,360]) {
    const path='/staffing/assignments?assignmentId='+fixture.assignment;
    const page=await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
    try {
      await page.goto(base+'/login');
      await page.getByLabel('Tên đăng nhập',{exact:true}).fill(fixture.hr);
      await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.waitForURL(url=>url.pathname!=='/login');
      await page.goto(base+path);
      const button=page.getByRole('button',{name:before?'Sửa phân bổ':'Giảm phân bổ hoặc thu hẹp ngày',exact:true});
      await button.waitFor();
      if (!before) {
        assert.equal(await page.getByRole('button',{name:'Sửa phân bổ',exact:true}).count(),0);
        await page.getByRole('button',{name:'Hoàn thành',exact:true}).waitFor();
        await page.getByRole('button',{name:'Hủy phân công',exact:true}).waitFor();
      }
      await button.focus();
      await button.press('Enter');
      const dialog=page.getByRole('dialog');
      await dialog.waitFor();
      const allocation=dialog.getByRole('spinbutton',{name:'Phân bổ (%)'});
      const save=dialog.getByRole('button',{name:'Lưu phân công',exact:true});
      if (before) assert.equal(await allocation.getAttribute('max'),'100');
      else {
        const limit=Number(await allocation.inputValue());
        const start=dialog.getByLabel('Ngày bắt đầu',{exact:true});
        const end=dialog.getByLabel('Ngày kết thúc',{exact:true});
        assert.equal(await start.getAttribute('min'),fixture.startsOn);
        assert.equal(await end.getAttribute('max'),fixture.endsOn);
        assert.equal(Number(await allocation.getAttribute('max')),limit);
        const description=await allocation.getAttribute('aria-describedby');
        await dialog.locator('#'+description).getByText(/Tài khoản Employee đang bị khóa/).waitFor();
        await allocation.fill(String(limit+1));
        assert.equal(await save.isDisabled(),true);
        await allocation.fill(String(limit-1));
        await start.fill(new Date(Date.parse(fixture.startsOn)-86400000).toISOString().slice(0,10));
        assert.equal(await save.isDisabled(),true);
        await start.fill(fixture.startsOn);
        await end.fill(new Date(Date.parse(fixture.endsOn)+86400000).toISOString().slice(0,10));
        assert.equal(await save.isDisabled(),true);
        await end.fill(fixture.endsOn);
        assert.equal(await save.isEnabled(),true);
      }
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
      assert.ok(overflow<=2);
      await page.screenshot({path:join(output,(before?'before-':'after-')+width+'-locked-assignment.png'),fullPage:true});
      if (!before&&width===1440) {
        await save.click();
        await page.getByText('Đã cập nhật phân công.',{exact:true}).waitFor();
      }
      results.push({width,path,state:'PASS'});
    } catch (error) {
      results.push({width,path,state:'FAIL',error:String(error.message)});
    } finally { await page.close(); }
  }
}
