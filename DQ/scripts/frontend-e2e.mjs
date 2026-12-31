// Run with a local dev server and Playwright available; see README.md.
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BASE_URL || 'http://127.0.0.1:4201';
const output = process.env.E2E_OUTPUT || 'tmp/e2e';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
await context.addInitScript(() => localStorage.setItem("dq.datasource", "demo"));
const page = await context.newPage(); page.setDefaultTimeout(12000);
const runtimeErrors = []; page.on('pageerror', e => runtimeErrors.push(e.message));
let passed = 0;
function assert(value, name) { if (!value) throw Error(name); console.log(`PASS ${++passed}: ${name}`); }
const button = (name, exact = true) => page.getByRole('button', { name, exact });
async function confirm(name) { await page.getByRole('dialog').waitFor(); await page.getByRole('dialog').getByRole('button', { name, exact: true }).click(); await page.getByRole('dialog').waitFor({ state: 'hidden' }); }
async function db() { return page.evaluate(() => JSON.parse(localStorage.getItem('dq.frontend.v1'))); }
async function goto(path) { await page.goto(`${base}${path}`); }
async function snapshot(name) { await page.screenshot({ path: `${output}/${name}.png`, fullPage: true }); }
try {
  await goto('/'); await page.getByRole('heading', { name: '問卷探索' }).waitFor();
  assert(await page.locator('tbody tr').count() === 3, 'public list excludes unpublished drafts');
  await page.locator('#survey-name').fill('課程'); await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1); assert(true, 'instant keyword search');
  await page.locator('#survey-name').fill('不存在'); await page.getByRole('heading', { name: '沒有找到符合的問卷' }).waitFor(); assert(true, 'search empty state');
  await button('清除條件 ↺').click();
  await page.getByRole('button', { name: '開啟日曆' }).first().click();
  await page.locator('mat-calendar').waitFor(); assert(!(await page.locator('mat-calendar').innerText()).includes('December'), 'calendar uses Chinese locale');
  // Material ignores Escape while its opening animation is in progress.
  await page.waitForFunction(()=>{const panel=document.querySelector('mat-datepicker-content');return panel?.classList.contains('mat-datepicker-content-animations-enabled') && !panel.classList.contains('mat-datepicker-content-animating') && panel.contains(document.activeElement);});
  await page.keyboard.press('Escape'); await page.locator('mat-calendar').waitFor({state:'hidden'});
  await snapshot('01-public-list');
  await goto('/surveys/3/fill'); await page.getByRole('heading', { name: '目前無法填寫' }).waitFor(); assert(await page.locator('form').count() === 0, 'upcoming fill URL blocked');
  await goto('/surveys/1/fill'); await page.getByText('這份問卷已結束，現在可以查看統計結果。').waitFor(); assert(true, 'ended fill URL blocked');
  await goto('/surveys/4/fill'); await page.getByRole('heading', { name: '找不到問卷' }).waitFor(); assert(true, 'unpublished fill URL hidden');
  await goto('/surveys/2/confirm'); await page.getByRole('heading', { name: '暫時無法確認作答' }).waitFor(); assert(true, 'confirmation without session is blocked');
  await goto('/surveys/3/results'); await page.getByRole('heading', { name: '統計尚未開放' }).waitFor(); assert(true, 'upcoming results blocked');
  await goto('/admin'); await page.getByRole('heading', { name: '問卷管理', exact: true }).waitFor(); assert(await page.locator('tbody tr').count() === 4, 'admin lists published and unpublished');
  assert(await page.getByRole('checkbox', { name: '選取 課程滿意度調查', exact: true }).isDisabled(), 'active survey cannot be selected for deletion');
  await snapshot('02-admin-list');
  await goto('/admin/surveys/2/edit'); await page.getByText('唯讀模式：為保留作答資料的一致性，這份問卷無法修改。').waitFor(); assert(await page.locator('#survey-title').count() === 0, 'direct editor URL locks active survey');
  await goto('/admin/surveys/new'); await button('下一步 →').click(); await page.getByText('請填寫問卷標題。', { exact: true }).waitFor(); assert(true, 'new survey enforces metadata');
  await page.locator('#survey-title').fill('端到端測試問卷'); await page.locator('#survey-description').fill('這是一份完整流程測試，涵蓋單選、複選與文字回答。');
  await page.reload(); await page.locator('#survey-title').waitFor(); assert(await page.locator('#survey-title').inputValue() === '端到端測試問卷', 'editor session survives refresh');
  await button('下一步 →').click(); await button('＋ 新增題目').click(); await page.locator('#question-title').fill('你願意推薦這個工具嗎？');
  await page.getByRole('textbox', { name: '選項 1', exact: true }).fill('願意'); await page.getByRole('textbox', { name: '選項 2', exact: true }).fill('願意'); await button('加入題目').click(); await page.getByText('選項不能空白或重複。').waitFor(); assert(true, 'duplicate options rejected');
  await page.getByRole('textbox', { name: '選項 2', exact: true }).fill('暫時不會'); await button('加入題目').click();
  await button('＋ 新增題目').click(); await page.locator('#question-title').fill('你最喜歡哪些功能？'); await page.locator('#question-type').selectOption('multiple'); await page.getByRole('textbox', { name: '選項 1', exact: true }).fill('功能教學'); await page.getByRole('textbox', { name: '選項 2', exact: true }).fill('實作練習'); await button('加入題目').click();
  await button('＋ 新增題目').click(); await page.locator('#question-title').fill('想補充的建議'); await page.locator('#question-type').selectOption('text'); await page.getByRole('checkbox', { name: '設為必填' }).uncheck(); await button('加入題目').click();
  await page.waitForFunction(()=>document.querySelectorAll('.question-row').length===3);
  assert(await page.locator('.question-row').count() === 3, 'three dynamic question types can be added');
  await page.locator('.question-row').first().getByRole('button', { name: '編輯', exact: true }).click(); await page.locator('#question-title').fill('你會推薦這個工具嗎？'); await button('儲存題目變更').click(); await page.locator('.question-editor').waitFor({ state: 'hidden' }); await page.waitForFunction(() => document.querySelector('.question-row h3')?.textContent?.includes('你會推薦這個工具嗎？')); assert((await page.locator('.question-row').first().innerText()).includes('你會推薦'), 'question edit updates its title');
  await button('下一步 →').click(); await page.getByText('請確認標題、日期與題目內容。可以先儲存為草稿，準備好後再發布。').waitFor(); await snapshot('03-editor-preview');
  await button('僅儲存草稿').click(); await confirm('儲存草稿'); await page.waitForURL('**/admin');
  let data = await db(); const id = data.surveys.find(s => s.name === '端到端測試問卷').id;
  assert(data.surveys.find(s => s.id === id).published === false, 'save-only stores unpublished draft');
  await goto('/'); assert(await page.getByText('端到端測試問卷', { exact: true }).count() === 0, 'draft remains hidden from public');
  await goto(`/admin/surveys/${id}/edit`); await button('03　預覽發布').click(); await button('儲存並發布 ↗').click(); await confirm('儲存並發布'); await page.waitForURL('**/admin');
  await goto('/'); await page.getByRole('link', { name: '端到端測試問卷', exact: true }).click(); await page.waitForURL(`**/surveys/${id}/fill`); assert(true, 'published survey is immediately fillable');
  await button('下一步，確認內容 →').click(); await page.getByText('請填寫姓名。', { exact: true }).waitFor(); assert(true, 'empty response blocked');
  await page.waitForFunction(()=>document.activeElement?.id==='fill-error-summary');assert(true,'validation failure focuses accessible error summary');await page.locator('#fill-error-summary').getByRole('link',{name:'姓名',exact:true}).click();assert(await page.locator('#respondent-name').evaluate(el=>el===document.activeElement)&&page.url().endsWith('/fill'),'error link focuses field without leaving questionnaire');
  await page.locator('#respondent-name').fill('測試填答者'); await page.locator('#respondent-phone').fill('0912345678'); await page.locator('#respondent-email').fill('Journey@Example.com');
  await page.getByRole('radio', { name: '願意', exact: true }).check(); await page.getByRole('checkbox', { name: '功能教學', exact: true }).check(); await page.getByRole('checkbox', { name: '實作練習', exact: true }).check(); await page.getByRole('textbox', { name: '想補充的建議', exact: true }).fill('謝謝，整體操作很順暢！');
  await page.reload(); await page.locator('#respondent-name').waitFor(); assert(await page.locator('#respondent-name').inputValue() === '測試填答者' && await page.getByRole('checkbox', { name: '實作練習' }).isChecked(), 'respondent session preserves fields and multi-select');
  await snapshot('04-fill'); await button('下一步，確認內容 →').click(); await page.waitForURL(`**/surveys/${id}/confirm`);
  assert(await page.locator('input,textarea').count() === 0 && await page.getByText('暫時不會', { exact: true }).count() === 0, 'confirmation is read-only and only selected answers appear');
  await button('← 返回修改').click(); await confirm('返回修改'); await page.waitForURL(`**/surveys/${id}/fill`); assert(await page.locator('#respondent-email').inputValue() === 'Journey@Example.com', 'return-to-edit preserves respondent');
  await page.getByRole('textbox', { name: '想補充的建議', exact: true }).fill('修改後的建議'); await button('下一步，確認內容 →').click(); await page.waitForURL(`**/surveys/${id}/confirm`); await snapshot('05-confirm');
  await button('確認送出 ✓').click(); await confirm('取消'); assert(page.url().endsWith('/confirm'), 'submission modal can be cancelled');
  await button('確認送出 ✓').click(); await confirm('送出問卷'); await page.waitForURL(base + '/');
  data = await db(); const submitted = data.responses.find(r => r.surveyId === id); assert(submitted.respondent.email === 'journey@example.com' && submitted.answers[data.surveys.find(s=>s.id===id).questions[1].id].includes(';'), 'final submission normalizes email and serializes multi-select');
  assert(await page.evaluate(id => sessionStorage.getItem(`dq.fill.${id}`), id) === null, 'session cleared after successful submission');
  await goto(`/surveys/${id}/fill`); await page.locator('#respondent-name').fill('重複填寫'); await page.locator('#respondent-phone').fill('0912345678'); await page.locator('#respondent-email').fill('JOURNEY@example.com'); await page.getByRole('radio', { name: '願意', exact: true }).check(); await page.getByRole('checkbox', { name: '功能教學', exact: true }).check(); await button('下一步，確認內容 →').click(); await page.getByText('這個 Email 已經填寫過這份問卷，請勿重複填寫。').waitFor(); assert(true, 'case-insensitive duplicate email rejected');
  await goto(`/admin/surveys/${id}/responses`); await page.getByRole('link', { name: '查看內容 ↗' }).click(); await page.getByText('修改後的建議', { exact: true }).waitFor(); assert(await page.locator('input,textarea').count() === 0, 'admin can read the final answer detail without editing');
  await goto(`/surveys/${id}/results`); await page.getByRole('heading', { name: '端到端測試問卷' }).waitFor(); assert((await page.locator('.legend').innerText()).includes('100%'), 'single-choice chart reflects real response'); assert(Math.abs((await page.locator('.bar-row strong').allTextContents()).reduce((sum,value)=>sum+parseFloat(value),0)-100)<0.2, 'multi-select option shares total approximately 100 percent');
  await goto('/surveys/2/results'); await page.locator('.pie').waitFor(); await snapshot('06-statistics');
  await goto('/admin/surveys/2/responses'); await page.getByRole('link', { name: '查看內容 ↗' }).first().waitFor(); assert(await page.locator('tbody tr').count() === 10, 'responses default pagination uses 10'); await page.getByRole('button', { name: '下一頁', exact: true }).click(); await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 2); assert(true, 'responses pagination advances');
  await goto('/admin'); await page.getByRole('checkbox', { name: '選取 工作空間體驗調查', exact: true }).check(); await page.getByRole('button', { name: /刪除選取/ }).click(); await confirm('取消'); assert((await db()).surveys.some(s => s.id === 4), 'cancelled deletion keeps data'); await page.getByRole('button', { name: /刪除選取/ }).click(); await confirm('確認刪除'); assert(!(await db()).surveys.some(s => s.id === 4), 'eligible draft deletion persists');
  for (const path of ['/',`/surveys/2/fill`,`/surveys/2/results`,'/admin','/admin/surveys/new','/admin/surveys/2/responses']) {
    await page.setViewportSize({ width: 390, height: 844 }); await goto(path); await page.locator('.container').waitFor(); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `mobile has no document overflow: ${path}`);
    if (path === '/') await snapshot('07-mobile-list'); if (path === '/surveys/2/fill') await snapshot('08-mobile-fill'); if (path === '/admin/surveys/new') await snapshot('09-mobile-editor');
  }
  await goto('/no-such-page'); await page.getByRole('heading', { name: '找不到頁面' }).waitFor(); assert(true, 'unknown URL shows usable fallback');
  assert(runtimeErrors.length === 0, `no browser runtime exceptions: ${runtimeErrors.join('; ')}`);
  console.log(`ALL ${passed} CHECKS PASSED`);
} catch(error) { await page.screenshot({path:output+'/failure.png',fullPage:true}); console.error('Demo failure route:',page.url(),'Runtime errors:',runtimeErrors); console.error((await page.locator('main').innerText()).slice(0,1200)); throw error; } finally { await browser.close(); }
