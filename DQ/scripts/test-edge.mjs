// Launch Edge through Playwright: avoids the Windows Edge launcher stub exiting early.
import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const child=spawn(process.execPath,['node_modules/@angular/cli/bin/ng.js','test','--watch=false','--no-browsers',...process.argv.slice(2)],{stdio:['ignore','pipe','pipe']});
let browser;let launching=false;let timer;
let launchError;
const capture=async()=>{try{browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage();await page.goto('http://localhost:9876/');}catch(error){launchError=error;child.kill();}};
child.stdout.on('data',data=>{const text=data.toString();process.stdout.write(text);if(!launching && text.includes('Karma') && text.includes('started')){launching=true;void capture();}});
child.stderr.on('data',data=>process.stderr.write(data));
try{
 const code=await Promise.race([new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Angular test timeout')),120000);})]);
 if(launchError)throw launchError;
 if(code!==0)throw Error('Angular tests failed: '+code);
}finally{clearTimeout(timer);if(child.exitCode===null)child.kill();if(browser)await browser.close();}
