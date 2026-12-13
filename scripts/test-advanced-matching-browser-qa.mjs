import assert from 'node:assert/strict';
import {join} from 'node:path';

export async function verifyV33Browser(browser,base,password,fixture,output,results) {
  for(const width of [1440,768,360]) {
    for(const role of ['ADMIN','HR','MANAGER','EMPLOYEE']) {
      const page=await browser.newPage({viewport:{width,height:900},locale:'vi-VN'});
      page.setDefaultTimeout(8000);
      const shot=async name=>page.screenshot({path:join(output,role+'-'+width+'-'+name+'.png'),fullPage:true});
      try {
        await page.goto(base+'/login');
        await page.getByLabel('Tên đăng nhập',{exact:true}).fill(fixture[role]);
        await page.getByLabel('Mật khẩu',{exact:true}).fill(password);
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
        await page.waitForURL(url=>url.pathname!=='/login');
        const project='/staffing/projects/'+fixture.project;
        if(role==='ADMIN') {
          await page.goto(base+'/staffing/dashboard');
          await page.getByRole('heading',{level:1}).first().waitFor();
          assert.equal(new URL(page.url()).pathname,'/staffing/dashboard');
          await shot('dashboard');
          await page.goto(base+project);
          await page.waitForURL(url=>url.pathname!==project);
          results.push({role,width,state:'PASS'});
          continue;
        }
        await page.goto(base+project);
        if(role==='HR') {
          await page.getByRole('button',{name:'Nhu cầu nhân sự',exact:true}).click();
          await page.locator('article').filter({has:page.getByRole('heading',{name:'Kỹ sư tích hợp',exact:true})})
            .getByRole('button',{name:'Sửa vai trò',exact:true}).click();
          const editor=page.getByRole('dialog');
          const weight=editor.getByRole('spinbutton',{name:'Trọng số'}).first();
          await weight.fill('0');
          assert.equal(await editor.getByRole('button',{name:'Lưu vai trò'}).isDisabled(),true);
          await weight.fill('3');
          await shot('weights');
          await editor.press('Escape');
          await editor.waitFor({state:'hidden'});
        }
        await page.getByRole('button',{name:role==='EMPLOYEE'?'Mức phù hợp của tôi':'Ứng viên',exact:true}).click();
        const picker=page.getByLabel('Vai trò dự án');
        const option=picker.locator('option').filter({hasText:'Kỹ sư tích hợp'});
        await picker.selectOption({label:(await option.textContent()).trim()});
        if(role!=='EMPLOYEE') {
          await page.getByRole('searchbox',{name:'Tên hoặc username ứng viên'}).fill(fixture.names[0].split(' ').at(-1));
        }
        await page.getByLabel('Bắt đầu tham gia',{exact:true}).fill(fixture.window.from);
        await page.getByLabel('Kết thúc tham gia',{exact:true}).fill(fixture.window.to);
        await page.getByLabel('Tỷ lệ mong muốn (%)',{exact:true}).fill(String(fixture.window.allocation));
        await page.getByRole('button',{name:role==='EMPLOYEE'?'Kiểm tra mức phù hợp':'Lọc ứng viên',exact:true}).click();
        if(role==='EMPLOYEE') {
          await page.getByRole('heading',{name:'Khóa học cho kỹ năng còn thiếu'}).waitFor();
          await page.getByRole('link',{name:'Mở Skill Gap'}).waitFor();
          await page.getByRole('link',{name:'Mở lộ trình'}).waitFor();
          assert.equal(await page.getByRole('combobox',{name:'Tìm ứng viên để so sánh'}).count(),0);
        } else {
          const search=page.getByRole('combobox',{name:'Tìm ứng viên để so sánh'});
          await search.fill(fixture.names[0]);
          await page.getByRole('option').filter({hasText:fixture.names[0]}).waitFor();
          await search.press('ArrowDown');
          await search.press('Enter');
          await page.locator('article').filter({has:page.getByRole('heading',{name:fixture.names[1],exact:true})})
            .getByRole('button',{name:'Chọn so sánh',exact:true}).click();
          const compare=page.getByRole('button',{name:'So sánh (2/4)',exact:true});
          await compare.focus();
          await compare.press('Enter');
          const dialog=page.getByRole('dialog',{name:'So sánh ứng viên'});
          for(const name of fixture.names) await dialog.getByRole('heading',{name,exact:true}).waitFor();
          await shot('compare');
          await dialog.press('Escape');
          await dialog.waitFor({state:'hidden'});
          if(role==='HR') {
            await page.locator('article').filter({has:page.getByRole('heading',{name:fixture.names[0],exact:true})})
              .getByRole('button',{name:'Phân công',exact:true}).click();
            await page.getByRole('dialog',{name:'Xác nhận phân công'}).waitFor();
            await shot('assign');
            await page.getByRole('dialog').press('Escape');
            await page.getByRole('dialog').waitFor({state:'hidden'});
          } else assert.equal(await page.getByRole('button',{name:'Phân công',exact:true}).count(),1);
        }
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
        assert.ok(overflow<=2,'Horizontal overflow '+overflow);
        await shot('matching');
        results.push({role,width,state:'PASS'});
      } catch(error) { results.push({role,width,state:'FAIL',error:String(error.message)}); }
      finally { await page.close(); }
    }
  }
}
