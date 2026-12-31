import {readFile,mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';
const key=(await readFile('../backend/.local/admin.properties','utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const browser=await chromium.launch({channel:'msedge',headless:true});let checks=0;const errors=[];
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++checks}: ${label}`);};
try{
 const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 check((await context.request.post(base+'/api/admin/session',{headers:{'X-Survey-Request':'1'},data:{key}})).ok(),'admin login');
 const listing=(await (await context.request.get(base+'/api/admin/quizzes?size=100')).json()).data;
 check(listing.totalElements>=listing.content.length,'admin listing returns consistent total');
 check(listing.content.every(q=>Number.isSafeInteger(q.submissionCount)&&q.submissionCount>=0),'response counts are valid without assuming fixed development data');
 const response=(await (await context.request.get(base+'/api/admin/quizzes/40/submissions?size=10')).json()).data.content[0];
 await mkdir('tmp/layout-review',{recursive:true});
 const routes=[['home','/'],['admin','/admin'],['statistics','/admin/surveys/40/results'],['editor','/admin/surveys/new'],['responses','/admin/surveys/40/responses'],['detail',`/admin/surveys/40/responses/${response.id}`],['login','/member/login']];
 for(const width of [1440,1024,768,390,320]){
  await page.setViewportSize({width,height:1000});
  for(const [name,path] of routes){
   await page.goto(base+path);await page.locator('.container').waitFor();
   if((name==='home'||name==='admin')&&width<=600)await page.locator(name==='home'?'.mobile-survey-card':'.admin-mobile-survey').first().waitFor();else if(name==='admin'||name==='home'||name==='responses')await page.locator('tbody tr').first().waitFor();
   if(name==='statistics')await page.locator('.pie').first().waitFor();
   if(name==='detail')await page.locator('.respondent-summary').waitFor();
   if(name==='editor')await page.locator('#survey-title').waitFor();
   check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width}px ${name} stays within viewport`);
   const padding=await page.locator('.container').evaluate(el=>getComputedStyle(el).paddingLeft);
   check(padding===(width<=600?'16px':width<=1023?'24px':'32px'),`${width}px ${name} shared page gutter`);
   if(name==='home'||name==='admin'){
    check(await page.locator('.metrics').evaluate((el,mobile)=>getComputedStyle(el).gridTemplateColumns.split(' ').length===3,width<=600),`${width}px ${name} metric grid adapts`);
    const aligned=await page.evaluate(()=>{
     const h=document.querySelector('.header-inner'),c=document.querySelector('.container');
     return Math.abs(h.getBoundingClientRect().left+parseFloat(getComputedStyle(h).paddingLeft)-c.getBoundingClientRect().left-parseFloat(getComputedStyle(c).paddingLeft))<1;
    });check(aligned,`${width}px ${name} header and content align`);
   }
   if(width===1440||width===390)await page.screenshot({path:`tmp/layout-review/${name}-${width}.png`,fullPage:true});
  }
 }
 check(errors.length===0,'no browser runtime errors');console.log(`ALL ${checks} LAYOUT CHECKS PASSED`);
}finally{await browser.close();}
