import {readFile,mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200',output='tmp/ended-surveys-e2e';
await mkdir(output,{recursive:true});
const key=(await readFile('../backend/.local/admin.properties','utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const browser=await chromium.launch({channel:'msedge',headless:true});
let checks=0;const errors=[];
function check(value,label){if(!value)throw Error(label);console.log(`PASS ${++checks}: ${label}`);}
try{
 const publicContext=await browser.newContext({viewport:{width:1440,height:1100}});
 const context=await browser.newContext({viewport:{width:1440,height:1100}});
 const login=await context.request.post(base+'/api/admin/session',{headers:{'X-Survey-Request':'1'},data:{key}});
 check(login.ok(),'admin login');
 const page=await context.newPage(),pub=await publicContext.newPage();
 for(const p of [page,pub]){p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));}
 const api=async path=>{const r=await context.request.get(base+path);check(r.ok(),'API '+path);return (await r.json()).data;};
 for(const id of [40,41]){
  const quiz=await api(`/api/quizzes/${id}`),stats=await api(`/api/quizzes/${id}/statistics`);
  check(quiz.status==='已結束'&&stats.submissionCount===12,`${id} ended with 12 responses`);
  for(const [p,path] of [[pub,`/surveys/${id}/results`],[page,`/admin/surveys/${id}/results`]]){
   await p.goto(base+path);await p.locator('.pie').first().waitFor();
   check((await p.locator('.metric-value').allTextContents()).join(',')==='12,6',path+' correct metrics');
   const cards=p.locator('section.card').filter({has:p.locator('.question-heading')});
   check(await cards.count()===6,path+' six question cards');
   for(let i=0;i<quiz.questions.length;i++){
    const q=quiz.questions[i],s=stats.questions.find(v=>v.questionId===q.id),card=cards.nth(i);
    check((await card.locator('.question-kind').innerText()).includes(`${s.answeredCount} 人回答 · ${12-s.answeredCount} 人未填`),path+` question ${i+1} denominator`);
    if(q.type==='TEXT'){
     check(JSON.stringify(await card.locator('.text-response').allTextContents())===JSON.stringify(s.textAnswers),path+' text replies match API');
    }else{
     if(q.type==='SINGLE'){
      check((await card.locator('.pie').evaluate(e=>getComputedStyle(e).backgroundImage)).includes('conic-gradient'),path+` question ${i+1} renders pie`);
      const legend=await card.locator('.legend-row').allTextContents();
      check(q.options.every((o,j)=>legend[j].includes(`${s.options.find(v=>v.optionId===o.id).selectCount} 人`)),path+` question ${i+1} legend counts`);
      await card.getByRole('button',{name:'長條圖',exact:true}).click();
     }
     const bars=card.locator('.bar-row');await bars.last().waitFor();check(await bars.count()===q.options.length,path+` question ${i+1} bar count`);
     for(let j=0;j<q.options.length;j++){
      const n=s.options.find(v=>v.optionId===q.options[j].id).selectCount;
      const percent=Math.round(n/s.answeredCount*1000)/10;
      check((await bars.nth(j).innerText()).includes(`${percent}%`)&&Math.abs(await bars.nth(j).locator('.bar-fill').evaluate(e=>parseFloat(e.style.width))-percent)<0.01,path+` question ${i+1} option ${j+1} bar matches`);
     }
    }
   }
  }
  await page.screenshot({path:`${output}/${id}-statistics-desktop.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});
  check(await page.locator('.segment-control button').evaluateAll(buttons=>buttons.every(button=>getComputedStyle(button).whiteSpace==='nowrap')),`${id} mobile chart buttons stay horizontal`);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${id} statistics mobile fits`);
  await page.screenshot({path:`${output}/${id}-statistics-mobile.png`,fullPage:true});
  await page.setViewportSize({width:1440,height:1100});
  const list=await api(`/api/admin/quizzes/${id}/submissions?size=100`);
  await page.goto(base+`/admin/surveys/${id}/responses`);await page.getByRole('link',{name:'查看內容 ↗'}).first().waitFor();
  check(await page.locator('tbody tr').count()===10,`${id} response page has 10 rows`);
  await page.getByRole('button',{name:'下一頁',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('tbody tr').length===2);
  check(true,`${id} pagination shows remaining 2`);
  for(const row of list.content){
   const detail=await api(`/api/admin/quizzes/${id}/submissions/${row.id}`);
   await page.goto(base+`/admin/surveys/${id}/responses/${row.id}`);await page.locator('.respondent-summary').waitFor();
   const basic=await page.locator('.detail-grid dd').allTextContents(),r=detail.respondent;
   check(JSON.stringify(basic)===JSON.stringify([r.name,r.phone,r.email,r.age===null?'未填寫':`${r.age} 歲`]),`${id}/${row.id} identity fields`);
   const expected=quiz.questions.map(q=>{
    const answer=detail.answers[String(q.id)];if(!answer?.trim())return '未填寫';
    return q.type==='TEXT'?answer:q.options.filter(o=>answer.split(';').includes(String(o.id))).map(o=>o.optionText).join('、');
   });
   check(JSON.stringify(await page.locator('.answer-text').allTextContents())===JSON.stringify(expected),`${id}/${row.id} all answers match selected options`);
   check(await page.locator('main input,main textarea,main select').count()===0,`${id}/${row.id} read-only`);
  }
  await page.reload();await page.locator('.respondent-summary').waitFor();
  await page.screenshot({path:`${output}/${id}-detail-desktop.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${id} detail mobile fits`);
  await page.screenshot({path:`${output}/${id}-detail-mobile.png`,fullPage:true});
  await page.setViewportSize({width:1440,height:1100});
  check((await publicContext.request.get(base+`/api/admin/quizzes/${id}/submissions/${list.content[0].id}`)).status()===401,`${id} private details require login`);
 }
 check(errors.length===0,'no browser runtime errors');
 console.log(`ALL ${checks} ENDED SURVEY CHECKS PASSED`);
}finally{await browser.close();}
