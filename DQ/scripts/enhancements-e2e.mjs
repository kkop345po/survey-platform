import {mkdir,readFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://127.0.0.1:4200';const output=process.env.E2E_OUTPUT||'tmp/ui-enhancements';await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true});let count=0;const errors=[];
const check=(value,name)=>{if(!value)throw Error(name);console.log(`PASS ${++count}: ${name}`);};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},acceptDownloads:true});const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.locator('tbody tr').first().waitFor();
 check(await page.locator('.metric-icon svg').count()===0 && await page.locator('.metric-note').count()===3,'metric summaries retain labels and explanations without decorative icons');
 const published=(await (await context.request.get(base+'/api/quizzes?size=100')).json()).data.content;const upcoming=published.filter(s=>s.status==='尚未開始');
 const filters=page.getByRole('group',{name:'依問卷狀態快速篩選',exact:true});await filters.getByRole('button',{name:/^尚未開始/}).click();await page.waitForFunction(()=>[...document.querySelectorAll('.status-filters button')].some(el=>el.textContent.trim().startsWith('尚未開始')&&el.getAttribute('aria-pressed')==='true'));if(upcoming.length)await page.getByText(upcoming[0].title,{exact:true}).waitFor();else await page.getByRole('heading',{name:'沒有找到符合的問卷',exact:true}).waitFor();check(await filters.getByRole('button',{name:/^尚未開始/}).getAttribute('aria-pressed')==='true','status quick filter updates results and accessible state');
 await filters.getByRole('button',{name:/^可填寫/}).click();await page.getByRole('link',{name:'前端學習與課程體驗調查',exact:true}).waitFor();check(await page.locator('tbody tr').count()===5,'active status filter restores five open questionnaires');await page.screenshot({path:output+'/list-desktop.png',fullPage:true});
 await page.goto(base+'/surveys/15/results');await page.locator('.pie').first().waitFor();const downloading=page.waitForEvent('download');await page.getByRole('button',{name:'匯出統計 CSV',exact:true}).click();const download=await downloading;await download.saveAs(output+'/statistics.csv');const bytes=await readFile(output+'/statistics.csv');const csv=bytes.toString('utf8');
 check(bytes[0]===0xef && bytes[1]===0xbb && bytes[2]===0xbf && csv.includes('比例(%)'),'CSV downloads with Chinese-compatible UTF-8 BOM and statistic columns');
 check(csv.includes('[測試資料]') && !csv.includes('@example.com') && !csv.includes('0900000000'),'statistics export contains answers and excludes respondent identity fields');
 await page.getByRole('button',{name:'複製問卷連結',exact:true}).click();await page.locator('#share-url').waitFor();check(await page.locator('#share-url').inputValue()===base+'/surveys/15/fill','share action exposes a usable questionnaire link');await page.screenshot({path:output+'/statistics-desktop.png',fullPage:true});
 for(const path of ['/','/surveys/15/results','/member/register']){await page.setViewportSize({width:390,height:844});await page.goto(base+path);await page.locator('.container').waitFor();check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile layout fits '+path);}
 await page.screenshot({path:output+'/register-mobile.png',fullPage:true});check(errors.length===0,'no browser runtime errors');console.log(`ALL ${count} ENHANCEMENT CHECKS PASSED`);
}finally{await browser.close();}
