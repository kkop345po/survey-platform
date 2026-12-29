import {readFile,mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';
const key=(await readFile('../backend/.local/admin.properties','utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const browser=await chromium.launch({channel:'msedge',headless:true});
let count=0;const saved=[],errors=[];let context;
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++count}: ${label}`);};
try{
 context=await browser.newContext({viewport:{width:1440,height:1100}});
 const headers={'X-Survey-Request':'1'};
 check((await context.request.post(base+'/api/admin/session',{headers,data:{key}})).ok(),'admin login');
 const api=async path=>{const r=await context.request.get(base+path);if(!r.ok())throw Error(path);return (await r.json()).data;};
 const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await mkdir('tmp/copy-survey-e2e',{recursive:true});
 for(const sourceId of [36,19,40]){
  const source=await api(`/api/admin/quizzes/${sourceId}`);
  const responseCount=source.isPublished&&source.status!=='尚未開始'?(await api(`/api/admin/quizzes/${sourceId}/submissions?size=100`)).totalElements:0;
  await page.goto(base+'/admin');await page.getByRole('searchbox').fill(source.title);
  const row=page.locator('tbody tr').filter({has:page.getByRole('link',{name:source.title,exact:true})});
  await row.getByRole('link',{name:'複製',exact:true}).click();
  await page.getByRole('heading',{name:'複製為新問卷',exact:true}).waitFor();
  check(await page.locator('#survey-title').inputValue()===source.title.slice(0,115)+'（副本）',`${sourceId} copied title`);
  const title=`QA-COPY-${sourceId}-${Date.now()}`;
  await page.locator('#survey-title').fill(title);
  await page.reload();await page.getByRole('heading',{name:'複製為新問卷',exact:true}).waitFor();
  check(await page.locator('#survey-title').inputValue()===title,`${sourceId} unsaved copy survives refresh`);
  check(await page.getByText('已恢復這個分頁中尚未儲存的問卷草稿。',{exact:true}).count()===1,`${sourceId} restore notice`);
  await page.getByRole('button',{name:'下一步 →',exact:true}).click();
  await page.waitForFunction(expected=>document.querySelectorAll('.question-row').length===expected,source.questions.length);
  check(await page.locator('.question-row').count()===source.questions.length,`${sourceId} all questions copied`);
  await page.getByRole('button',{name:'下一步 →',exact:true}).click();
  await page.getByRole('button',{name:'僅儲存草稿',exact:true}).click();
  const saving=page.waitForResponse(r=>r.url().endsWith('/api/admin/quizzes')&&r.request().method()==='POST');
  await page.getByRole('dialog').getByRole('button',{name:'儲存草稿',exact:true}).click();
  const result=await saving;check(result.ok(),`${sourceId} creates through POST`);
  const copy=(await result.json()).data;saved.push(copy);
  check(copy.id!==sourceId&&!copy.isPublished&&copy.status==='未發佈',`${sourceId} new ID and unpublished status`);
  const shape=quiz=>quiz.questions.map(q=>({title:q.title,type:q.type,required:q.isRequired,options:q.options.map(o=>o.optionText)}));
  check(JSON.stringify(shape(copy))===JSON.stringify(shape(source)),`${sourceId} types, options and required flags retained`);
  check(copy.questions.every(q=>source.questions.every(s=>q.id!==s.id)),`${sourceId} independent question IDs`);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  check(copy.startDate===today&&copy.endDate>=today,`${sourceId} dates reset for new questionnaire`);
  check((await context.request.get(base+`/api/quizzes/${copy.id}`)).status()===404,`${sourceId} copy hidden from public`);
  check(JSON.stringify(await api(`/api/admin/quizzes/${sourceId}`))===JSON.stringify(source),`${sourceId} original unchanged`);
  if(source.isPublished&&source.status!=='尚未開始')check((await api(`/api/admin/quizzes/${sourceId}/submissions?size=100`)).totalElements===responseCount,`${sourceId} original responses preserved`);
 }
 await page.goto(base+'/admin/surveys/40/copy');await page.getByRole('heading',{name:'複製為新問卷',exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile copy editor fits');
 await page.screenshot({path:'tmp/copy-survey-e2e/copy-mobile.png',fullPage:true});
 await page.goto(base+'/admin/surveys/new');await page.locator('#survey-title').waitFor();
 check(await page.locator('#survey-title').inputValue()==='','copy draft does not overwrite ordinary new draft');
 check(errors.length===0,'no browser runtime errors');
 console.log(`ALL ${count} COPY CHECKS PASSED`);
}finally{
 if(context){for(const copy of saved){const r=await context.request.delete(base+`/api/admin/quizzes/${copy.id}?version=${copy.version}`,{headers:{'X-Survey-Request':'1'}});if(!r.ok())throw Error('Temporary copy cleanup failed');}console.log(`Removed ${saved.length} temporary copies; original surveys retained.`);}
 await browser.close();
}
