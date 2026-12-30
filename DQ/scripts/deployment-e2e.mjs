// Run ONLY against the disposable Compose environment created by CI.
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
if(process.env.SURVEY_DISPOSABLE_TEST!=='1')throw Error('Requires an explicitly disposable test database');
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://localhost:8088';
const key=(await readFile('../.local/container-secrets/survey.admin.key','utf8')).trim();
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||undefined});let checks=0;let activePage;
const check=(v,n)=>{if(!v)throw Error(n);console.log(`PASS ${++checks}: ${n}`);};
const suffix=randomBytes(6).toString('hex');
const title='CI問卷-'+suffix,email=`ci-${suffix}@example.com`,password='CI-'+suffix+'-Password';
try{
 const admin=await browser.newContext();
 check((await admin.request.post(base+'/api/admin/session',{headers:{'X-Survey-Request':'1'},data:{key}})).ok(),'generated administrator key works');
 const page=await admin.newPage();page.setDefaultTimeout(20000);
 const confirm=async name=>{await page.getByRole('dialog').getByRole('button',{name,exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});};
 await page.goto(base+'/admin/surveys/new');await page.locator('#survey-title').fill(title);await page.locator('#survey-description').fill('Disposable CI fixture, never imported into development or production');
 await page.getByRole('button',{name:'下一步 →',exact:true}).click();await page.getByRole('button',{name:'＋ 新增題目',exact:true}).click();
 await page.locator('#question-title').fill('原始問題');await page.getByRole('textbox',{name:'選項 1',exact:true}).fill('願意');await page.getByRole('textbox',{name:'選項 2',exact:true}).fill('普通');await page.getByRole('button',{name:'加入題目',exact:true}).click();
 await page.locator('.question-row').first().getByRole('button',{name:'編輯',exact:true}).click();await page.locator('#question-title').fill('你願意推薦嗎？');await page.getByRole('button',{name:'儲存題目變更',exact:true}).click();await page.locator('.question-editor').waitFor({state:'hidden'});
 await page.locator('.question-row h3').filter({hasText:'你願意推薦嗎？'}).waitFor();check(true,'question creation and editing');
 await page.getByRole('button',{name:'下一步 →',exact:true}).click();await page.getByRole('button',{name:'儲存並發布 ↗',exact:true}).click();await confirm('儲存並發布');await page.waitForURL('**/admin');
 const list=(await (await admin.request.get(base+'/api/admin/quizzes?keyword='+encodeURIComponent(title))).json()).data;
 const id=list.content.find(q=>q.title===title).id;check(Number.isSafeInteger(id),'new questionnaire generated without fixed fixture IDs');
 const detail=(await (await admin.request.get(base+`/api/admin/quizzes/${id}`)).json()).data;check(detail.isPublished,'publication persisted');
 const member=await browser.newContext({viewport:{width:390,height:844}});const p=await member.newPage();activePage=p;p.setDefaultTimeout(20000);
 await p.goto(base+'/member/register');await p.locator('#account-name').fill('CI會員');await p.locator('#account-email').fill(email);await p.locator('#account-phone').fill('0912345678');await p.locator('#account-password').fill(password);await p.locator('#account-confirm').fill(password);await p.getByRole('button',{name:'註冊並登入',exact:true}).click();await p.waitForURL('**/member/history');check(true,'mobile registration');
 await p.goto(base+`/surveys/${id}/fill`);await p.getByRole('radio',{name:'願意',exact:true}).check();await p.getByRole('button',{name:'下一步，確認內容 →',exact:true}).click();await p.waitForURL('**/confirm');
 let stats=(await (await member.request.get(base+`/api/quizzes/${id}/statistics`)).json()).data;check(stats.submissionCount===0,'confirmation does not write a response');
 await p.getByRole('button',{name:'確認送出 ✓',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'送出問卷',exact:true}).click();await p.waitForURL(base+'/');
 const completed=p.locator('.mobile-survey-card').filter({has:p.getByRole('heading',{name:title,exact:true})});
 await completed.getByRole('button',{name:'已填寫',exact:true}).waitFor();
 check(await completed.getByRole('button',{name:'已填寫',exact:true}).isDisabled(),'submitted questionnaire fill action is disabled');
 check(await completed.getByRole('link',{name:/^開始填寫：/}).count()===0,'completed mobile card has no fill link');
 check(await completed.evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(231, 236, 239)','completed card uses grey background');
 await p.reload();await p.locator('.mobile-survey-card').filter({has:p.getByRole('heading',{name:title,exact:true})}).getByRole('button',{name:'已填寫',exact:true}).waitFor();check(true,'completed state survives reload');
 await p.setViewportSize({width:1440,height:1000});const completedRow=p.locator('tbody tr').filter({hasText:title});await completedRow.getByRole('button',{name:'已填寫',exact:true}).waitFor();check(await completedRow.getByRole('button',{name:'已填寫',exact:true}).isDisabled(),'desktop completed fill action is disabled');check(await completedRow.locator('a[href$="/fill"]').count()===0,'desktop completed row has no fill link');check(await completedRow.evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(231, 236, 239)','desktop completed row uses grey background');await p.setViewportSize({width:390,height:844});await p.goto(base+`/surveys/${id}/fill`);await p.getByText('你已經填寫過這份問卷，無法重複填寫。',{exact:true}).waitFor();check(await p.locator('form').count()===0,'direct fill URL cannot bypass completed state');
 const duplicate=await member.request.post(base+`/api/quizzes/${id}/submissions`,{headers:{'X-Survey-Request':'1'},data:{version:detail.version,name:'CI會員',phone:'0912345678',email,age:null,answers:[{questionId:detail.questions[0].id,optionIds:[detail.questions[0].options[0].id]}]}});
 check(duplicate.status()===409,'server rejects a second member response');
 await p.goto(base+`/surveys/${id}/results`);await p.locator('.pie').waitFor();check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile statistics fit');
 stats=(await (await member.request.get(base+`/api/quizzes/${id}/statistics`)).json()).data;check(stats.submissionCount===1,'statistics reflect actual submitted answer');
 await p.goto(base+'/member/profile');await p.locator('#profile-name').fill('CI更新會員');await p.locator('#profile-current').fill(password);await p.locator('#profile-new').fill(password+'2');await p.locator('#profile-confirm').fill(password+'2');await p.getByRole('button',{name:'儲存會員資料',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'確認儲存',exact:true}).click();await p.getByText('會員資料已更新。',{exact:true}).waitFor();check(true,'mobile profile and password update');await p.getByRole('button',{name:'登出帳號',exact:true}).click();await p.waitForURL(base+'/');await p.goto(base+'/member/login');await p.locator('#account-email').fill(email);await p.locator('#account-password').fill(password+'2');await p.getByRole('button',{name:'登入會員',exact:true}).click();await p.waitForURL('**/member/history');check(true,'mobile login using changed password restores own history');
 for(const width of [390,320]){await p.setViewportSize({width,height:844});for(const path of ['/member/profile','/member/history',`/surveys/${id}/results`]){await p.goto(base+path);await p.locator('.container').waitFor();check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width}px ${path}`);}}
 const outsider=await browser.newContext();check((await outsider.request.get(base+'/api/admin/quizzes')).status()===401,'administrator data remains private');
 check((await outsider.request.post(base+'/api/member/session',{data:{email,password}})).status()===403,'CSRF custom header is required');
 for(let i=0;i<12;i++)await outsider.request.post(base+'/api/member/session',{headers:{'X-Survey-Request':'1'},data:{email:'missing@example.com',password:'wrong-password'}});
 check((await outsider.request.post(base+'/api/member/session',{headers:{'X-Survey-Request':'1'},data:{email:'missing@example.com',password:'wrong-password'}})).status()===429,'production login rate limiting');
 console.log(`ALL ${checks} DISPOSABLE DEPLOYMENT CHECKS PASSED`);
}catch(error){if(activePage)console.error(await activePage.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width})).slice(0,12)));throw error;}finally{await browser.close();}
