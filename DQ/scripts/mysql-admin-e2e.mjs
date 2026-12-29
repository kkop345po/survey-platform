import {readFile,mkdir,writeFile,unlink} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';
const backend=resolve('../backend');
const key=(await readFile(resolve(backend,'.local/admin.properties'),'utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const marker='QA管理-'+randomBytes(8).toString('hex');
const meta=resolve(backend,'.local/admin-fixtures.json');await writeFile(meta,JSON.stringify({marker}));
const sql=command=>execFileSync('C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe',['--defaults-extra-file=.local/mysql-client.cnf','--default-character-set=utf8mb4','--batch','--skip-column-names'],{cwd:backend,input:command,encoding:'utf8'}).trim();
const output=process.env.E2E_OUTPUT||'tmp/mysql-admin-e2e';await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});const errors=[];let count=0;
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++count}: ${label}`);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100}});const publicContext=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const headers={'X-Survey-Request':'1'};
 const login=await context.request.post(base+'/api/admin/session',{headers,data:{key}});check(login.ok(),'admin test session established');
 const api=async(path,method='GET',data)=>{const response=await context.request.fetch(base+path,{method,headers,data});const json=await response.json();if(!response.ok())throw Error(`${method} ${path}: ${response.status()} ${json.message}`);return json.data;};
 const now=new Date();const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);const later=new Date(now.getTime()+7*86400000);const futureDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(later);
 const questions=[{title:'整體感受',type:'SINGLE',required:true,options:['滿意','普通']},{title:'喜歡哪些內容',type:'MULTIPLE',required:true,options:['實作','教材']},{title:'建議',type:'TEXT',required:false,options:[]}];
 const create=async(suffix,published,start=today)=>api('/api/admin/quizzes','POST',{title:marker+'-'+suffix,description:'僅供自動驗證，完成後清除',startDate:start,endDate:futureDate,published,version:null,questions});
 const active=await create('active',true);const other=await create('other',true);const future=await create('future',true,futureDate);const draft=await create('draft',false);const extra=await create('extra',false);
 const answers=active.questions.map(q=>q.type==='TEXT'?{questionId:q.id,text:'自動驗證建議'}:{questionId:q.id,optionIds:q.options.map(o=>o.id).slice(0,q.type==='SINGLE'?1:2)});
 let firstId;
 for(let i=1;i<=12;i++){
  const response=await publicContext.request.post(base+`/api/quizzes/${active.id}/submissions`,{headers,data:{version:active.version,name:`測試填答者${String(i).padStart(2,'0')}`,phone:'0912345678',email:`qa-${marker.slice(5)}-${i}@example.com`,age:i===1?25:null,answers}});
  if(!response.ok())throw Error('Unable to create temporary submission');if(i===1)firstId=(await response.json()).data.submissionId;
 }
 check(sql(`SELECT COUNT(*) FROM quiz_submission WHERE quiz_id=${active.id}`)==='12','twelve temporary responses persisted for pagination');
 check((await publicContext.request.get(base+`/api/admin/quizzes/${active.id}/submissions`)).status()===401,'anonymous list request rejected');
 check((await publicContext.request.get(base+`/api/admin/quizzes/${active.id}/submissions/${firstId}`)).status()===401,'anonymous detail request rejected');
 const privateResponse=await context.request.get(base+`/api/admin/quizzes/${active.id}/submissions`);check(privateResponse.headers()['cache-control']==='no-store','private responses cannot be cached');
 await page.goto(base+`/admin/surveys/${active.id}/responses`);await page.getByRole('link',{name:'查看內容 ↗'}).first().waitFor();check(await page.locator('tbody tr').count()===10,'Angular response page defaults to ten rows');
 await page.getByRole('button',{name:'下一頁',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===2);check(true,'response pagination fetches second server page');
 await page.getByRole('searchbox',{name:'搜尋填答者'}).fill('測試填答者01');await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===1 && document.querySelector('tbody').innerText.includes('測試填答者01'));check(true,'respondent name search updates immediately');
 await page.getByRole('link',{name:'查看內容 ↗'}).click();await page.getByText('自動驗證建議',{exact:true}).waitFor();check((await page.locator('main').innerText()).includes('0912345678') && await page.locator('main input,main textarea').count()===0,'detail shows respondent and read-only selected answers');
 check((await page.locator('main').innerText()).includes('實作、教材') && !(await page.locator('main').innerText()).includes('普通'),'detail includes both selected choices and hides unselected options');
 await page.reload();await page.getByText('自動驗證建議',{exact:true}).waitFor();check(true,'direct detail URL survives refresh');await page.screenshot({path:output+'/response-detail.png',fullPage:true});
 check((await context.request.get(base+`/api/admin/quizzes/${other.id}/submissions/${firstId}`)).status()===404,'response detail cannot be read under another quiz ID');
 check((await context.request.get(base+`/api/admin/quizzes/${future.id}/submissions`)).status()===409,'future questionnaire response list is unavailable');
 await page.goto(base+`/admin/surveys/${active.id}/responses`);await page.getByRole('link',{name:'查看內容 ↗'}).first().waitFor();await page.getByRole('searchbox',{name:'搜尋填答者'}).fill('@EXAMPLE.COM');await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===10);check((await page.locator('.pagination-row').innerText()).includes('12'),'email search is case insensitive and retains total');
 await page.getByRole('searchbox',{name:'搜尋填答者'}).fill('找不到這位填答者');await page.getByRole('heading',{name:'沒有符合的填寫紀錄',exact:true}).waitFor();check(true,'unmatched search shows genuine empty state');
 await page.route('**/api/admin/quizzes/*/submissions?**',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({success:false,message:'測試載入失敗',data:null})}));
 await page.getByRole('searchbox',{name:'搜尋填答者'}).fill('');await page.getByRole('alert').filter({hasText:'測試載入失敗'}).waitFor();check(await page.getByRole('heading',{name:'還沒有收到回饋',exact:true}).count()===0,'server failure is not presented as no responses');
 await page.unroute('**/api/admin/quizzes/*/submissions?**');await page.getByRole('button',{name:'重試載入',exact:true}).click();await page.getByRole('link',{name:'查看內容 ↗'}).first().waitFor();check(true,'response load can recover with retry');
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:output+'/responses-mobile.png',fullPage:true});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'response list fits mobile viewport');await page.setViewportSize({width:1440,height:1100});
 await page.goto(base+'/admin');await page.getByRole('searchbox').fill(marker);await page.getByRole('checkbox',{name:'選取 '+draft.title,exact:true}).waitFor();check(await page.getByRole('checkbox',{name:'選取 '+active.title,exact:true}).isDisabled(),'active answered quiz cannot be selected for deletion');
 const conflict=await context.request.delete(base+'/api/admin/quizzes',{headers,data:{quizzes:[{id:draft.id,version:draft.version},{id:active.id,version:active.version}]}});check(conflict.status()===409 && (await context.request.get(base+`/api/admin/quizzes/${draft.id}`)).ok(),'invalid mixed batch does not delete an eligible draft');
 const stale=await context.request.delete(base+`/api/admin/quizzes/${draft.id}?version=99`,{headers});check(stale.status()===409,'stale delete revision rejected');
 const confirm=async name=>{const modal=page.getByRole('dialog');await modal.waitFor();await modal.getByRole('button',{name,exact:true}).click();await modal.waitFor({state:'hidden'});};
 await page.getByRole('checkbox',{name:'選取 '+draft.title,exact:true}).check();await page.getByRole('checkbox',{name:'選取 '+extra.title,exact:true}).check();await page.getByRole('button',{name:/刪除選取/}).click();await confirm('取消');check((await context.request.get(base+`/api/admin/quizzes/${draft.id}`)).ok(),'cancelled deletion preserves database records');
 await page.getByRole('button',{name:/刪除選取/}).click();const deleting=page.waitForResponse(r=>r.url().endsWith('/api/admin/quizzes') && r.request().method()==='DELETE');await confirm('確認刪除');check((await deleting).ok(),'Angular submits confirmed batch deletion');await page.getByRole('link',{name:draft.title,exact:true}).waitFor({state:'hidden'});
 check((await context.request.get(base+`/api/admin/quizzes/${draft.id}`)).status()===404 && (await context.request.get(base+`/api/admin/quizzes/${extra.id}`)).status()===404,'deleted quizzes disappear from database');
 check(sql(`SELECT COUNT(*) FROM question WHERE quiz_id IN (${draft.id},${extra.id})`)==='0','deleted questionnaire children removed');
 await api(`/api/admin/quizzes/${future.id}?version=${future.version}`,'DELETE');check((await publicContext.request.get(base+`/api/quizzes/${future.id}`)).status()===404,'single-delete API removes eligible future questionnaire');
 check(sql(`SELECT COUNT(*) FROM quiz_submission WHERE quiz_id=${active.id}`)==='12','answered questionnaire and all responses preserved');
 check(errors.length===0,'no browser runtime errors');console.log(`ALL ${count} ADMIN RECORD CHECKS PASSED`);
}finally{
 await browser.close();
 const ids=sql(`SELECT id FROM quiz WHERE title LIKE '${marker}-%'`).split(/\s+/).filter(Boolean).map(Number);
 if(ids.some(id=>!Number.isSafeInteger(id)||id<=0))throw Error('Invalid cleanup scope');
 if(ids.length){const scope=ids.join(',');sql(`START TRANSACTION;DELETE FROM quiz_answer_detail WHERE quiz_id IN (${scope});DELETE FROM quiz_submission WHERE quiz_id IN (${scope});DELETE o FROM question_option o JOIN question q ON q.id=o.question_id WHERE q.quiz_id IN (${scope});DELETE FROM question WHERE quiz_id IN (${scope});DELETE FROM quiz WHERE id IN (${scope}) AND title LIKE '${marker}-%';COMMIT;`);}
 await unlink(meta);console.log('Temporary admin fixtures removed; other surveys preserved.');
}
