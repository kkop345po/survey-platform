import {readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';
const key=(await readFile('../backend/.local/admin.properties','utf8')).match(/^survey\.admin\.key=(.+)$/m)[1].trim();
const browser=await chromium.launch({channel:'msedge',headless:true});let count=0;
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++count}: ${label}`);};
function contrast(a,b){
 const luminance=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
 const first=luminance(a),second=luminance(b);return (Math.max(first,second)+.05)/(Math.min(first,second)+.05);
}
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.request.post(base+'/api/admin/session',{headers:{'X-Survey-Request':'1'},data:{key}});
 const page=await context.newPage();await page.goto(base+'/admin');await page.locator('tbody tr').first().waitFor();
 check(await page.locator('html').getAttribute('lang')==='zh-Hant','Traditional Chinese document language');
 const fonts=await page.evaluate(async()=>{
  const normal=await document.fonts.load('400 16px "Survey TC"','問卷平台');
  const bold=await document.fonts.load('700 16px "Survey TC"','問卷平台');
  return {normal:normal.some(f=>f.status==='loaded'),bold:bold.some(f=>f.status==='loaded'),family:getComputedStyle(document.body).fontFamily,lineBreak:getComputedStyle(document.body).lineBreak};
 });
 check(fonts.normal&&fonts.bold&&fonts.family.includes('Survey TC'),'CJK regular and bold font faces actually load');
 check(fonts.lineBreak==='strict','Chinese line breaking uses strict punctuation rules');
 check(await page.getByRole('heading',{name:'問卷管理',exact:true}).count()===1,'page heading names questionnaire context');
 check(await page.locator('.eyebrow,.metric-icon,.section-kicker').count()===0,'no decorative headings or metric icons');
 const values=await page.locator('.metric-value').allTextContents();check(values.join(',')==='11,2,84','real counts use consistent unpadded numbers');
 const primary=await page.getByRole('link',{name:'＋ 建立問卷',exact:true}).evaluate(el=>({color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor}));
 check(contrast(primary.color,primary.background)>=4.5,'primary action contrast exceeds 4.5 to 1');
 const body=await page.evaluate(()=>({color:getComputedStyle(document.body).color,background:getComputedStyle(document.body).backgroundColor}));
 check(contrast(body.color,body.background)>=4.5,'body text contrast exceeds 4.5 to 1');
 check(await page.locator('.app-header').evaluate(el=>getComputedStyle(el).backgroundColor)==='rgb(245, 240, 231)','navigation follows selected warm paper surface');
 const gradients=await page.evaluate(()=>[...document.querySelectorAll('main *')].filter(el=>{
  const bg=getComputedStyle(el).backgroundImage;return bg.includes('gradient')&&!el.classList.contains('pie');
 }).length);check(gradients===0,'no decorative gradients in management interface');
 await page.getByRole('checkbox',{name:'選取 新進同仁學習需求（草稿）',exact:true}).check();
 const row=page.locator('tbody tr').filter({has:page.getByRole('link',{name:'新進同仁學習需求（草稿）',exact:true})});
 check(await row.evaluate(el=>getComputedStyle(el).boxShadow.includes('inset')),'selected table row has a distinct state');
 await page.goto(base+'/admin/surveys/40/results');await page.locator('.pie').first().waitFor();
 const api=(await (await context.request.get(base+'/api/quizzes/40/statistics')).json()).data;
 const detail=(await (await context.request.get(base+'/api/quizzes/40')).json()).data;
 const cards=page.locator('section.card').filter({has:page.locator('.question-heading')});
 for(let index=0;index<detail.questions.length;index++){
  const question=detail.questions[index];if(question.type==='TEXT')continue;
  const stats=api.questions.find(q=>q.questionId===question.id),max=Math.max(...stats.options.map(o=>o.selectCount));
  const card=cards.nth(index);
  if(question.type==='SINGLE'){
   const dots=card.locator('.legend-dot');const colors=await dots.evaluateAll(els=>els.map(e=>getComputedStyle(e).backgroundColor));
   const leading=colors.indexOf('rgb(155, 63, 45)');
   check(leading>=0&&stats.options.find(o=>o.optionId===question.options[leading].id).selectCount===max,'pie accent follows actual leading option '+question.id);
  }else{
   const colors=await card.locator('.bar-fill').evaluateAll(els=>els.map(e=>getComputedStyle(e).backgroundColor));const leading=colors.indexOf('rgb(155, 63, 45)');
   check(leading>=0&&stats.options.find(o=>o.optionId===question.options[leading].id).selectCount===max,'bar accent follows actual leading option '+question.id);
  }
 }
 console.log(`ALL ${count} UNSLOP CHECKS PASSED`);
}finally{await browser.close();}
