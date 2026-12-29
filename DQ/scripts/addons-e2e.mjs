import {readFile,mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';
const key=(await readFile('../backend/.local/admin.properties','utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const browser=await chromium.launch({channel:'msedge',headless:true});
let count=0,context;const copies=[],errors=[];
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++count}: ${label}`);};
function csvRows(text){
 const rows=[];let row=[],cell='',quoted=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
  const c=text[i],next=text[i+1];
  if(c==='"'){if(quoted&&next==='"'){cell+='"';i++;}else quoted=!quoted;}
  else if(!quoted&&c===','){row.push(cell);cell='';}
  else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&next==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(row.length||cell){row.push(cell);rows.push(row);}return rows;
}
try{
 context=await browser.newContext({viewport:{width:1440,height:1100},acceptDownloads:true});
 const headers={'X-Survey-Request':'1'};
 const login=async()=>{const r=await context.request.post(base+'/api/admin/session',{headers,data:{key}});if(!r.ok())throw Error('Login failed');};await login();
 const api=async path=>{const r=await context.request.get(base+path);if(!r.ok())throw Error(path);return (await r.json()).data;};
 const baseline=await api('/api/admin/quizzes?size=100');const source=await api('/api/admin/quizzes/40');
 const before=await api('/api/admin/quizzes/40/submissions?size=100');
 const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 const downloads=[];page.on('download',d=>downloads.push(d));
 const confirm=async name=>{const dialog=page.getByRole('dialog');await dialog.waitFor();await dialog.getByRole('button',{name,exact:true}).click();await dialog.waitFor({state:'hidden'});};
 await mkdir('tmp/addons-e2e',{recursive:true});
 await page.goto(base+'/admin');await page.getByRole('searchbox').fill(source.title);
 const row=page.locator('tbody tr').filter({has:page.getByRole('link',{name:source.title,exact:true})});
 const exporting=page.waitForEvent('download');await row.getByRole('button',{name:'匯出範本',exact:true}).click();
 const template=await exporting;await template.saveAs('tmp/addons-e2e/template.json');const text=await readFile('tmp/addons-e2e/template.json','utf8');const data=JSON.parse(text);
 check(data.format==='survey-platform-template'&&data.version===1&&data.survey.questions.length===6,'downloaded complete versioned questionnaire template');
 check(!text.includes('dq-ended-demo')&&!text.includes('isPublished')&&!text.includes('startDate')&&!text.includes('submission')&&!Object.hasOwn(data.survey.questions[0],'id'),'template excludes identities, response records, source IDs and dates');
 const upload=async(content,name='template.json')=>page.locator('input[type=file]').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(content)});
 await upload('invalid');await page.getByRole('alert').filter({hasText:'不是有效的 JSON'}).waitFor();check(true,'invalid JSON is rejected');
 await upload(JSON.stringify({...data,version:99}));await page.getByRole('alert').filter({hasText:'不支援的問卷範本'}).waitFor();check(true,'unsupported version rejected');
 await upload('x'.repeat(1024*1024+1));await page.getByRole('alert').filter({hasText:'不可超過 1 MB'}).waitFor();check(true,'oversized file rejected before import');
 const bad=structuredClone(data);bad.survey.questions[0].options=['重複','重複'];await upload(JSON.stringify(bad));await page.getByRole('alert').filter({hasText:'不重複'}).waitFor();check(true,'duplicate imported options rejected');
 await upload(text);await confirm('取消');check(page.url().endsWith('/admin'),'cancel import stays on management list');
 await upload(text);await confirm('匯入範本');await page.getByRole('heading',{name:'匯入為新問卷',exact:true}).waitFor();
 check((await api('/api/admin/quizzes?size=100')).totalElements===baseline.totalElements,'import does not insert until final save');
 const title='QA-IMPORT-'+Date.now();await page.locator('#survey-title').fill(title);
 await page.getByRole('button',{name:'下一步 →',exact:true}).click();await page.locator('.question-row').first().waitFor();check(await page.locator('.question-row').count()===6,'imported questions can be edited');
 await page.reload();await page.locator('.question-row').first().waitFor();check(await page.locator('.question-row').count()===6,'import draft survives refresh');
 await page.getByRole('button',{name:'下一步 →',exact:true}).click();await page.getByRole('button',{name:'僅儲存草稿',exact:true}).click();
 const saving=page.waitForResponse(r=>r.url().endsWith('/api/admin/quizzes')&&r.request().method()==='POST');await confirm('儲存草稿');
 const saved=(await (await saving).json()).data;copies.push(saved);
 check(!saved.isPublished&&saved.id!==source.id&&saved.questions.length===6,'import creates independent unpublished draft');
 check(saved.questions.every(q=>source.questions.every(s=>s.id!==q.id)),'new question IDs do not reuse source IDs');
 check((await context.request.get(base+`/api/quizzes/${saved.id}`)).status()===404,'imported draft stays private');
 check(JSON.stringify(await api('/api/admin/quizzes/40'))===JSON.stringify(source),'source questionnaire remains unchanged');
 // 全頁作答匯出，而非只匯出畫面上的十筆。
 await page.goto(base+'/admin/surveys/40/responses');await page.getByRole('link',{name:'查看內容 ↗'}).first().waitFor();
 check(await page.locator('tbody tr').count()===10,'response screen still displays only first page');
 const downloadCsv=async(name,identity=false)=>{const pending=page.waitForEvent('download');await page.getByRole('button',{name:'匯出作答 CSV',exact:true}).click();if(identity)await confirm('確認匯出');const d=await pending;await d.saveAs('tmp/addons-e2e/'+name);return readFile('tmp/addons-e2e/'+name,'utf8');};
 let csv=await downloadCsv('responses.csv');let rows=csvRows(csv);
 check(csv.startsWith('\uFEFF')&&rows.length===13&&rows[0].length===8,'CSV contains BOM, 12 records across pages and all 6 questions');
 check(!csv.includes('@example.com')&&!rows[0].includes('姓名')&&!csv.includes('0900000000'),'default export excludes respondent identity columns');
 check(rows.slice(1).map(r=>Number(r[0])).join(',')===before.content.map(r=>r.id).join(','),'CSV follows reverse submission order without truncation');
 check(csv.includes('未填寫')&&csv.includes('[測試資料／歷史展示]'),'optional blanks and text replies included');
 await page.getByRole('checkbox',{name:'包含姓名、手機、電子郵件及年齡',exact:true}).check();
 const previousDownloads=downloads.length;await page.getByRole('button',{name:'匯出作答 CSV',exact:true}).click();await confirm('取消');check(downloads.length===previousDownloads,'cancel identity confirmation does not download');
 csv=await downloadCsv('responses-identity.csv',true);rows=csvRows(csv);
 check(rows[0].includes('姓名')&&rows[0].length===12&&csv.includes('dq-ended-demo-q40-01@example.com')&&csv.includes('0900000000'),'explicit identity export includes all basic fields');
 await page.getByRole('searchbox',{name:'搜尋填答者',exact:true}).fill('dq-ended-demo-q40-01@');await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===1);
 csv=await downloadCsv('responses-filtered.csv',true);check(csvRows(csv).length===2&&csv.includes('q40-01@')&&!csv.includes('q40-02@'),'export respects active search filter');
 await page.route('**/api/admin/quizzes/40/submissions/export?**',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({success:false,message:'匯出測試暫時失敗',data:null})}));
 await page.getByRole('checkbox',{name:'包含姓名、手機、電子郵件及年齡',exact:true}).uncheck();await page.getByRole('button',{name:'匯出作答 CSV',exact:true}).click();await page.getByRole('alert').filter({hasText:'匯出測試暫時失敗'}).waitFor();check(true,'export failure shows actual server error instead of downloading invalid CSV');await page.unroute('**/api/admin/quizzes/40/submissions/export?**');
 const anonymous=await browser.newContext();check((await anonymous.request.get(base+'/api/admin/quizzes/40/submissions/export')).status()===401,'anonymous CSV export denied');await anonymous.close();
 await context.request.delete(base+'/api/admin/session',{headers});await page.getByRole('button',{name:'匯出作答 CSV',exact:true}).click();await page.getByRole('alert').filter({hasText:'請先登入管理工作台'}).waitFor();check(true,'expired management session cannot export');await login();
 csv=await downloadCsv('responses-recovered.csv');check(csvRows(csv).length===2&&await page.getByRole('alert').count()===0,'export recovers after management re-login');
 await page.setViewportSize({width:390,height:844});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'response export controls fit mobile');await page.screenshot({path:'tmp/addons-e2e/responses-mobile.png',fullPage:true});
 await page.goto(base+'/admin');await page.getByRole('button',{name:'匯入問卷範本',exact:true}).waitFor();check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'template management controls fit mobile');await page.screenshot({path:'tmp/addons-e2e/admin-mobile.png',fullPage:true});
 check(JSON.stringify(await api('/api/admin/quizzes/40/submissions?size=100'))===JSON.stringify(before),'all original response records unchanged');
 check(errors.length===0,'no browser runtime errors');console.log(`ALL ${count} ADDON CHECKS PASSED`);
}finally{
 if(context)for(const copy of copies){const r=await context.request.delete(base+`/api/admin/quizzes/${copy.id}?version=${copy.version}`,{headers:{'X-Survey-Request':'1'}});if(!r.ok())throw Error('Temporary import cleanup failed');}
 await browser.close();console.log('Only temporary imported drafts removed; original surveys and answers preserved.');
}
