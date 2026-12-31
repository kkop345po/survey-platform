// Read-only API/browser comparison; no questionnaire or submission writes.
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://localhost:4200';
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
let checks=0;const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++checks}: ${label}`);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const api=async path=>{const r=await context.request.get(base+path);if(!r.ok())throw Error('Read-only API '+r.status());return (await r.json()).data;};
 const listing=await api('/api/quizzes?page=0&size=100');let fixture;
 for(const quiz of listing.content.filter(q=>['進行中','已結束'].includes(q.status))){
  const detail=await api('/api/quizzes/'+quiz.id),stats=await api('/api/quizzes/'+quiz.id+'/statistics');
  const question=detail.questions.find(q=>q.type==='MULTIPLE'&&stats.questions.find(s=>s.questionId===q.id)?.options.reduce((total,o)=>total+o.selectCount,0)>0);
  if(question){fixture={quiz,question,stats:stats.questions.find(s=>s.questionId===question.id)};break;}
 }
 check(!!fixture,'find existing multi-choice statistics without fixed IDs');
 const {quiz,question,stats}=fixture;const total=stats.options.reduce((sum,o)=>sum+o.selectCount,0);
 const expected=question.options.map(o=>Math.round((stats.options.find(s=>s.optionId===o.id)?.selectCount??0)/total*1000)/10);
 const page=await context.newPage();await page.goto(base+'/surveys/'+quiz.id+'/results');
 const section=page.locator('section.card').filter({has:page.getByRole('heading',{name:question.title,exact:true})});
 await section.locator('.bar-row').first().waitFor();
 check(JSON.stringify((await section.locator('.bar-row strong').allTextContents()).map(parseFloat))===JSON.stringify(expected),'rendered percentages match count divided by all selections');
 check(await page.locator('.chart-note').count()===0,'calculation explanation is removed from the page');
 check(Math.abs(expected.reduce((a,b)=>a+b,0)-100)<=question.options.length*.05+.001,'rounded shares total approximately 100 percent');
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'匯出統計 CSV',exact:true}).click();
 const download=await downloadPromise;const stream=await download.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);const csv=Buffer.concat(chunks).toString('utf8');
 check(expected.every(value=>csv.includes('"'+value+'"')),'CSV uses the same option shares as the chart');
 for(const width of [390,320]){await page.setViewportSize({width,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px statistics fit');}
 console.log(`ALL ${checks} STATISTICS SHARE CHECKS PASSED`);
}finally{await browser.close();}
