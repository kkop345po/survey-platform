// 順序驗證避免多支瀏覽器測試的臨時資料互相影響；各測試自行限定清理範圍。
import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('tmp/core-regression',{recursive:true});
const available=['frontend-e2e','mysql-write-e2e','mysql-admin-e2e','editor-completion-e2e',
 'copy-survey-e2e','ended-surveys-e2e','member-e2e','enhancements-e2e','addons-e2e'];
const scripts=process.argv.length>2?process.argv.slice(2):available;
if(scripts.some(script=>!available.includes(script)))throw Error('Unknown regression suite');
for(const script of scripts){
 const result=spawnSync(process.execPath,[`scripts/${script}.mjs`],{
  env:{...process.env,BASE_URL:process.env.BASE_URL||'http://127.0.0.1:4200'},encoding:'utf8',timeout:180000});
 const log=(result.stdout||'')+(result.stderr||'');
 writeFileSync(`tmp/core-regression/${script}.log`,log);
 if(result.error||result.status!==0){console.error(log.slice(-6500));throw result.error||Error(`${script} failed`);}
 console.log(script+': '+log.split(/\r?\n/).filter(line=>line.includes('ALL ')).join(' | '));
}
console.log('ALL CORE REGRESSION SUITES PASSED');
