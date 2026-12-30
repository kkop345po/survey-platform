// Read-only browser checks. Demo answers remain in an isolated browser context.
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
const base = process.env.BASE_URL || 'http://localhost:4200';
let checks = 0;
const check = (value, label) => { if (!value) throw Error(label); console.log(`PASS ${++checks}: ${label}`); };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript(() => localStorage.setItem('dq.datasource', 'demo'));
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await mkdir('tmp/discovery-ux', { recursive: true });
  await page.goto(base); await page.locator('.survey-name').first().waitFor();
  const action = page.locator('.start-link').first();
  check(await action.isVisible(), 'desktop exposes an explicit start action');
  check((await action.boundingBox()).height >= 44, 'desktop start action is at least 44px high');
  await page.locator('#survey-name').fill('課程');
  await page.getByRole('button', { name: '移除關鍵字：課程', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#survey-name').value === '');
  check(true, 'keyword chip clears its own filter');
  check(await page.locator('#survey-name').evaluate(e => e === document.activeElement), 'removing a chip restores keyboard focus');
  await page.getByRole('button', { name: /^可填寫/ }).click();
  check(await page.getByRole('button', { name: '移除狀態篩選', exact: true }).isVisible(), 'selected status appears in applied filters');
  await page.getByRole('button', { name: '移除狀態篩選', exact: true }).click();
  await page.locator('.applied-filters').waitFor({ state: 'detached' });
  check(await page.locator('.applied-filters').count() === 0, 'removing the last filter removes the empty chip group');
  await page.screenshot({ path: 'tmp/discovery-ux/desktop.png', fullPage: true });
  for (const width of [1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px discovery has no page overflow`);
    if (width <= 600) {
      check(await page.locator('.mobile-survey-list').isVisible(), `${width}px uses mobile survey cards`);
      await page.locator('.mobile-survey-card h3').first().evaluate(e => e.textContent = '很長的問卷名稱'.repeat(20));
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px long survey name wraps`);
      await page.screenshot({ path: `tmp/discovery-ux/mobile-${width}.png`, fullPage: true });
    }
  }
  await page.getByRole('link', { name: /^開始填寫：/ }).first().click();
  await page.locator('#question-progress').waitFor();
  check((await page.locator('.stepper [aria-current="step"]').innerText()).replace(/\s/g,'') === '1填寫問卷', 'fill step exposes current step');
  check(await page.locator('.stepper').evaluate(e => {
    const steps = [...e.querySelectorAll('.stepper-item')];
    return steps.every(step => Math.abs(step.getBoundingClientRect().top - steps[0].getBoundingClientRect().top) < 1);
  }), '320px steps stay in one aligned row');
  check(!(await page.locator('main').innerText()).includes('MySQL'), 'public fill page hides database implementation details');
  const radio = page.locator('input[type=radio]').first();
  await radio.focus(); await page.keyboard.press('Space');
  check(await radio.isChecked(), 'options work using the keyboard');
  check(await radio.locator('..').locator('.option-state').innerText() === '已選取', 'selected option uses a text cue as well as color');
  await radio.locator('..').locator('span').first().evaluate(e => e.textContent = '長選項內容'.repeat(40));
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '320px long option preserves the page width');
  check((await page.locator('.fill-footer button[type=submit]').boundingBox()).height >= 44, 'mobile next action remains touch-friendly');
  await page.screenshot({ path: 'tmp/discovery-ux/fill-320.png', fullPage: true });
  check(errors.length === 0, 'no browser runtime errors');
  console.log(`ALL ${checks} DISCOVERY UX CHECKS PASSED`);
} finally { await browser.close(); }
