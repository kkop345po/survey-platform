// Creates unique temporary members/quizzes, then removes only this run's records.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.BASE_URL||'http://localhost:4200';
const marker='QA-OWNER-'+crypto.randomUUID().replaceAll('-','');
const email=marker.toLowerCase()+'@example.invalid',otherEmail='other-'+email,password='TestOnly-'+crypto.randomUUID();
const mysql=process.env.MYSQL_BIN||(process.platform==='win32'?'C:/Program Files/MySQL/MySQL Server 8.0/bin/mysql.exe':'mysql');
const sql=query=>execFileSync(mysql,['--defaults-extra-file=.local/mysql-client.cnf','--batch','--skip-column-names','--execute',query],{encoding:'utf8',cwd:resolve('../backend')}).trim();
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
let checks=0;const check=(v,n)=>{if(!v)throw Error(n);console.log(`PASS ${++checks}: ${n}`);};
const headers={'X-Survey-Request':'1'};
try{
 const owner=await browser.newContext({viewport:{width:390,height:1000}}),anonymous=await browser.newContext({viewport:{width:320,height:1000}}),other=await browser.newContext();
 const p=await owner.newPage();p.setDefaultTimeout(20000);
 await p.goto(base+'/member/register');await p.locator('#account-name').fill(marker);await p.locator('#account-email').fill(email);await p.locator('#account-phone').fill('0900000000');await p.locator('#account-password').fill(password);await p.locator('#account-confirm').fill(password);await p.getByRole('button',{name:'註冊並登入',exact:true}).click();await p.waitForURL('**/member/history');
 await p.getByRole('link',{name:'我的問卷',exact:true}).first().click();await p.getByRole('link',{name:'＋ 建立我的問卷',exact:true}).click();await p.locator('#survey-title').fill(marker+'-private');await p.locator('#survey-description').fill('Temporary owner workflow validation');
 check(await p.getByRole('radio',{name:/僅限連結/}).isChecked(),'new member questionnaire defaults to link-only');
 await p.getByRole('button',{name:'下一步 →',exact:true}).click();await p.getByRole('button',{name:'＋ 新增題目',exact:true}).click();await p.locator('#question-title').fill('Your comment');await p.locator('#question-type').selectOption('text');await p.getByRole('button',{name:'加入題目',exact:true}).click();await p.getByRole('button',{name:'下一步 →',exact:true}).click();await p.getByRole('button',{name:'僅儲存草稿',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'儲存草稿',exact:true}).click();await p.waitForURL('**/member/quizzes');
 const own=(await (await owner.request.get(base+'/api/member/quizzes')).json()).data.find(q=>q.survey.title===marker+'-private');const id=own.survey.id,token=own.shareToken;
 check(!!id,'member creates an owned draft using the editor');
 check((await anonymous.request.get(base+`/api/quizzes/${id}?access=${token}`)).status()===404,'draft stays hidden even with a valid share link');
 await other.request.post(base+'/api/member/register',{headers,data:{name:marker+'-other',email:otherEmail,phone:'0900000000',password}});
 check((await other.request.get(base+`/api/member/quizzes/${id}`)).status()===404,'another member cannot read the owner editor');
 const card=p.locator('.own-quiz').filter({has:p.getByRole('heading',{name:marker+'-private',exact:true})});
 await card.getByRole('button',{name:'發布問卷',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'確認發布',exact:true}).click();await card.getByRole('button',{name:'取得填寫連結',exact:true}).waitFor();
 check(true,'owner publishes the draft');
 const publicList=(await (await anonymous.request.get(base+'/api/quizzes?page=0&size=100')).json()).data;
 check(!publicList.content.some(q=>q.id===id),'link-only questionnaire is absent from public discovery');
 check((await anonymous.request.get(base+`/api/quizzes/${id}`)).status()===404,'guessing its numeric ID is insufficient');
 await card.getByRole('button',{name:'取得填寫連結',exact:true}).click();check((await p.locator('#own-link-'+id).inputValue()).endsWith('?access='+token),'owner receives the link with its access token');
 await card.getByRole('link',{name:'開啟填寫頁',exact:true}).click();await p.locator('#respondent-name').waitFor();
 check(p.url().includes('?access='),'SPA link opening preserves bearer access during resolution');
 const visitor=await anonymous.newPage();await visitor.goto(base+`/surveys/${id}/fill?access=${token}`);await visitor.locator('#respondent-name').fill('Temporary visitor');await visitor.locator('#respondent-phone').fill('0900000000');await visitor.locator('#respondent-email').fill('answer-'+email);await visitor.getByRole('textbox',{name:'Your comment',exact:true}).fill('Temporary linked answer');await visitor.getByRole('button',{name:'下一步，確認內容 →',exact:true}).click();await visitor.waitForURL('**/confirm?access=*');
 check(visitor.url().includes(token),'confirmation preserves access token');
 await visitor.getByRole('button',{name:'← 返回修改',exact:true}).click();await visitor.getByRole('dialog').getByRole('button',{name:'返回修改',exact:true}).click();await visitor.waitForURL('**/fill?access=*');check(await visitor.getByRole('textbox',{name:'Your comment',exact:true}).inputValue()==='Temporary linked answer','return to edit keeps both answer and access');
 await visitor.getByRole('button',{name:'下一步，確認內容 →',exact:true}).click();await visitor.getByRole('button',{name:'確認送出 ✓',exact:true}).click();await visitor.getByRole('dialog').getByRole('button',{name:'送出問卷',exact:true}).click();await visitor.waitForURL(base+'/');
 check(sql('SELECT COUNT(*) FROM quiz_submission WHERE quiz_id='+id)==='1','shared questionnaire accepts exactly one final submission');
 check((await anonymous.request.get(base+`/api/quizzes/${id}/statistics`)).status()===404,'private statistics are not public');
 check((await other.request.get(base+`/api/member/quizzes/${id}/statistics`)).status()===404,'other members cannot read owner statistics');
 await p.goto(base+`/member/quizzes/${id}/results`);await p.getByText('Temporary linked answer',{exact:true}).waitFor();check(true,'owner sees private questionnaire statistics');
 const today=new Date().toLocaleDateString('en-CA');
 const publicCreated=await owner.request.post(base+'/api/member/quizzes',{headers,data:{visibility:'PUBLIC',survey:{title:marker+'-public',description:'Temporary public questionnaire',startDate:today,endDate:today,published:true,version:null,questions:[{title:'Comment',type:'TEXT',required:true,options:[]}]}}});
 check(publicCreated.status()===201,'member can choose public publication');
 const publicId=(await publicCreated.json()).data.survey.id;check((await anonymous.request.get(base+`/api/quizzes/${publicId}`)).status()===200,'public member questionnaire is accessible without a token');
 await p.goto(base+'/member/quizzes');for(const width of [1440,768,390,320]){await p.setViewportSize({width,height:1000});await p.locator('.own-quiz').first().waitFor();check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+'px owner workspace fits');}
 console.log(`ALL ${checks} MEMBER QUESTIONNAIRE CHECKS PASSED`);
}finally{
 await browser.close();
 const ids=sql(`SELECT q.id FROM quiz q JOIN member_quiz m ON m.quiz_id=q.id JOIN member_account a ON a.id=m.member_id WHERE a.email='${email}' AND q.title IN ('${marker}-private','${marker}-public')`).split(/\s+/).filter(Boolean).map(Number);
 if(ids.some(id=>!Number.isSafeInteger(id)||id<=0))throw Error('Invalid temporary record scope');
 if(ids.length){const scope=ids.join(',');sql(`START TRANSACTION;DELETE FROM quiz_answer_detail WHERE quiz_id IN (${scope});DELETE FROM quiz_submission WHERE quiz_id IN (${scope});DELETE o FROM question_option o JOIN question q ON q.id=o.question_id WHERE q.quiz_id IN (${scope});DELETE FROM question WHERE quiz_id IN (${scope});DELETE FROM quiz WHERE id IN (${scope});COMMIT;`);}
 sql(`DELETE FROM member_account WHERE email IN ('${email}','${otherEmail}')`);
 console.log('Removed only this run\'s temporary quizzes, answers and members.');
}
