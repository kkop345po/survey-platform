// UI-only checks with fictional member responses; never writes credentials to MySQL.
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://localhost:4200';
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});let checks=0;
const check=(value,label)=>{if(!value)throw Error(label);console.log(`PASS ${++checks}: ${label}`);};
try{
 const context=await browser.newContext({viewport:{width:390,height:900}});const page=await context.newPage();let writes=0;
 page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/member/'))writes++;});
 await page.goto(base+'/member/register');await page.locator('#account-password').click();await page.locator('#account-password').fill('VisibilityTest123!');await page.locator('#account-confirm').fill('VisibilityTest123!');
 const toggle=page.getByRole('button',{name:'顯示密碼',exact:true});
 check(await toggle.isVisible(),'show-password action is visible');
 const inputBox=await page.locator('#account-password').boundingBox(),buttonBox=await toggle.boundingBox();
 check(Math.abs(inputBox.y-buttonBox.y)<5&&buttonBox.x>=inputBox.x+inputBox.width,'toggle sits beside the input rather than below it');
 await toggle.click();await page.waitForFunction(()=>document.querySelector('#account-password').type==='text');check(await page.locator('#account-password').getAttribute('type')==='text','click reveals password');
 check(await page.locator('#account-confirm').getAttribute('type')==='text','registration confirmation follows visible-password state');
 const hide=page.getByRole('button',{name:'隱藏密碼',exact:true});check(await hide.getAttribute('aria-pressed')==='true','toggle exposes pressed state');
 await hide.focus();await page.keyboard.press('Space');await page.waitForFunction(()=>document.querySelector('#account-password').type==='password');check(await page.locator('#account-password').getAttribute('type')==='password','keyboard hides password again');
 check(await page.locator('#account-password').inputValue()==='VisibilityTest123!'&&writes===0,'toggle preserves text without submitting');
 for(const width of [1440,390,320]){await page.setViewportSize({width,height:900});check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px password control fits');check((await page.getByRole('button',{name:'顯示密碼',exact:true}).boundingBox()).height>=44,width+'px toggle is touch-friendly');}
 await mkdir('tmp/password-visibility',{recursive:true});await page.screenshot({path:'tmp/password-visibility/register-320.png',fullPage:true});
 await context.route('**/api/member/session',r=>r.fulfill({json:{success:true,data:{authenticated:true,account:{id:999001,name:'UI Member',email:'ui@example.invalid',phone:'0900000000',role:'MEMBER',version:0}}}}));
 await page.goto(base+'/member/profile');await page.locator('#profile-current').fill('OriginalTest123!');await page.locator('#profile-new').fill('NewTest123!');await page.getByRole('button',{name:'顯示目前密碼',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#profile-current').type==='text');
 check(await page.locator('#profile-current').getAttribute('type')==='text'&&await page.locator('#profile-new').getAttribute('type')==='password','profile toggles each password independently');
 await page.getByRole('button',{name:'顯示新密碼',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#profile-new').type==='text');check(await page.locator('#profile-new').getAttribute('type')==='text','new password can be revealed');
 check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'320px profile password controls fit');
 console.log(`ALL ${checks} PASSWORD VISIBILITY CHECKS PASSED`);
}finally{await browser.close();}
