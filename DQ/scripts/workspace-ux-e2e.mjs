// Demo editor/admin + intercepted fictional member responses. Never writes MySQL.
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://localhost:4200';
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
let checks=0;const check=(v,n)=>{if(!v)throw Error(n);console.log(`PASS ${++checks}: ${n}`);};
try{
 await mkdir('tmp/workspace-ux',{recursive:true});
 const demo=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'no-preference'});
 await demo.addInitScript(()=>localStorage.setItem('dq.datasource','demo'));
 const page=await demo.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/admin');await page.locator('.admin-mobile-survey').first().waitFor();
 check(!await page.locator('.admin-desktop-list').isVisible(),'mobile admin exposes cards without horizontal table');
 const locked=page.locator('.admin-mobile-survey').filter({has:page.getByText('進行中',{exact:true})}).first();
 check(await locked.getByRole('checkbox').isDisabled(),'active survey stays protected from deletion');
 check((await locked.locator('.record-protection').innerText()).includes('無法刪除'),'mobile deletion restriction has a visible reason');
 const draft=page.locator('.admin-mobile-survey').filter({has:page.getByText('未發佈',{exact:true})}).first();
 await draft.getByRole('checkbox').check();await page.getByRole('button',{name:'刪除選取 (1)',exact:true}).waitFor();
 check(true,'selection count and bulk action update together');
 await page.getByRole('button',{name:'取消選取',exact:true}).click();
 check(await page.getByRole('button',{name:'刪除選取',exact:true}).isDisabled(),'clearing selection disables deletion');
 check((await draft.getByRole('link',{name:'編輯',exact:true}).boundingBox()).height>=44,'mobile edit action is touch-friendly');
 await page.screenshot({path:'tmp/workspace-ux/admin-320.png',fullPage:true});
 await page.goto(base+'/admin/surveys/new');await page.getByRole('button',{name:'下一步 →',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.id==='editor-error-summary');
 check(true,'editor validation focuses recoverable summary');
 await page.getByRole('link',{name:'返回基本資料',exact:true}).click();
 check(await page.locator('#survey-title').evaluate(e=>e===document.activeElement),'editor summary returns focus to metadata');
 await page.locator('#survey-title').fill('介面驗證問卷');await page.locator('#survey-description').fill('只存在此瀏覽器，不寫入資料庫。');
 await page.getByRole('button',{name:'下一步 →',exact:true}).click();
 await page.getByRole('button',{name:'＋ 新增題目',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.id==='question-title');check(true,'new question focuses the title');
 await page.locator('#question-title').fill('你喜歡哪個功能？');
 await page.getByRole('textbox',{name:'選項 1',exact:true}).fill('搜尋');await page.getByRole('textbox',{name:'選項 2',exact:true}).fill('填寫');
 await page.getByRole('button',{name:'加入題目',exact:true}).click();
 await page.waitForFunction(()=>document.activeElement?.id==='add-question');check(true,'saving question restores focus to add action');
 await page.locator('.question-row').getByRole('button',{name:'編輯',exact:true}).click();await page.waitForFunction(()=>document.activeElement?.id==='question-title');
 await page.locator('#question-title').fill('更新後的問題');await page.getByRole('button',{name:'儲存題目變更',exact:true}).click();
 check((await page.locator('.question-row h3').innerText()).includes('更新後'),'question edits still update the draft');
 for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:1000});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px editor fits');}
 await page.screenshot({path:'tmp/workspace-ux/editor-320.png',fullPage:true});
 const member=await browser.newContext({viewport:{width:390,height:900}});
 let account={id:999001,name:'介面測試會員',email:'ui@example.invalid',phone:'0900000000',role:'MEMBER',version:0};let updates=0;
 await member.route('**/api/member/**',async route=>{
  const request=route.request(),url=new URL(request.url());let data;
  if(url.pathname==='/api/member/session')data={authenticated:true,account};
  else if(url.pathname==='/api/member/profile'&&request.method()==='PUT'){updates++;const input=request.postDataJSON();account={...account,name:input.name,phone:input.phone,version:account.version+1};data=account;}
  else if(url.pathname==='/api/member/submissions'){const keyword=url.searchParams.get('keyword');const content=keyword?[]:[{id:999001,quizId:999001,title:'很長的會員填寫紀錄標題'.repeat(8),submittedAt:'2026-12-01T09:30:00+08:00'}];data={content,page:0,size:10,totalElements:content.length,totalPages:content.length?1:0};}
  else data=[];
  await route.fulfill({json:{success:true,message:'UI fixture',data}});
 });
 const profile=await member.newPage();profile.on('pageerror',e=>errors.push(e.message));
 await profile.goto(base+'/member/profile');await profile.locator('#profile-name').waitFor();
 await profile.locator('#profile-name').fill('');await profile.locator('#profile-phone').fill('123');await profile.getByRole('button',{name:'儲存會員資料',exact:true}).click();
 await profile.waitForFunction(()=>document.activeElement?.id==='profile-error-summary');
 check(updates===0,'invalid profile is not submitted');
 check(await profile.locator('#profile-phone').getAttribute('aria-invalid')==='true','profile inline error exposes invalid state');
 await profile.locator('#profile-error-summary').getByRole('link',{name:'手機',exact:true}).click();
 check(await profile.locator('#profile-phone').evaluate(e=>e===document.activeElement),'profile summary focuses invalid phone');
 await profile.getByRole('button',{name:'取消變更',exact:true}).click();
 check(await profile.locator('#profile-name').inputValue()===account.name,'cancel restores original member fields');
 await profile.locator('#profile-new').fill('short');await profile.getByRole('button',{name:'儲存會員資料',exact:true}).click();
 await profile.locator('#profile-current-error').getByText('請輸入目前密碼。',{exact:true}).waitFor();
 check(updates===0,'partial password change is rejected before request');
 await profile.getByRole('button',{name:'取消變更',exact:true}).click();await profile.locator('#profile-current').fill('PreviousTestPassword123');await profile.locator('#profile-new').fill('測試中文密碼不得使用');await profile.locator('#profile-confirm').fill('測試中文密碼不得使用');await profile.getByRole('button',{name:'儲存會員資料',exact:true}).click();await profile.locator('#profile-new-error').getByText(/不能包含中文/).waitFor();check(updates===0,'Chinese replacement password is rejected before API write');
 await profile.getByRole('button',{name:'取消變更',exact:true}).click();await profile.locator('#profile-name').fill('更新姓名');await profile.getByRole('button',{name:'儲存會員資料',exact:true}).click();
 await profile.getByRole('dialog').getByRole('button',{name:'確認儲存',exact:true}).click();await profile.getByText('會員資料已更新。',{exact:true}).waitFor();
 check(updates===1,'basic profile can save with all password fields empty using intercepted response');
 check(!await profile.locator('#profile-email').isEditable(),'email remains read-only');
 for(const width of [1440,768,390,320]){await profile.setViewportSize({width,height:1000});check(await profile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px member profile fits');}
 await profile.screenshot({path:'tmp/workspace-ux/profile-320.png',fullPage:true});
 await profile.goto(base+'/member/history');await profile.locator('.history-mobile-record').waitFor();
 check(!await profile.locator('.history-desktop-list').isVisible(),'member history uses mobile records');
 check(await profile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'long member record wraps at 320px');
 await profile.getByRole('searchbox',{name:'搜尋我的填寫紀錄',exact:true}).fill('不存在');await profile.getByRole('button',{name:'清除搜尋',exact:true}).click();await profile.locator('.history-mobile-record').waitFor();
 check(true,'member empty search recovers without reloading');
 check(errors.length===0,'no runtime errors in management and member flows');
 console.log(`ALL ${checks} WORKSPACE UX CHECKS PASSED`);
}finally{await browser.close();}
