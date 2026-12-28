// Visual QA pass with seeded data. Run after build; expects preview on QA_URL.
import { chromium } from '@playwright/test';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const url = process.env.QA_URL || 'http://127.0.0.1:4317/';
const out = path.resolve('qa', 'screenshots');
await mkdir(out, { recursive: true });
const pad = (n) => String(n).padStart(2, '0');
const at = (daysAgo, h, m) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.getTime(); };
const meals = [
  { id: 'm1', at: at(0, 8, 12), type: 'breakfast', foods: [{ id: 'latte', servings: 1 }, { id: 'whole_wheat', servings: 1 }], comment: '早上好呀，拿铁配面包，本喵闻到了。慢点喝，别烫着。', expression: 'happy' },
  { id: 'm2', at: at(0, 12, 30), type: 'lunch', foods: [{ id: 'rice', servings: 1 }, { id: 'tomato_egg', servings: 1 }], comment: '有菜有蛋，搭配得不错。本喵批准你慢慢吃，别烫着。', expression: 'proud' },
  { id: 'm3', at: at(0, 15, 40), type: 'snack', foods: [{ id: 'apple', servings: 1 }], comment: '这一顿轻轻的，本喵记好了。晚点饿了别硬扛，加餐也可以来问我。', expression: 'happy' },
  { id: 'm4', at: at(1, 19, 5), type: 'dinner', foods: [{ id: 'rice', servings: 1 }, { id: 'kung_pao', servings: 1 }], comment: '记好啦。这一顿的快乐和热量，本喵都替你收好了。', expression: 'happy', photo: true },
  { id: 'm5', at: at(2, 12, 20), type: 'lunch', foods: [{ id: 'beef_noodles', servings: 1 }], comment: '这顿吃得真扎实，本喵的小算盘都震了一下。下顿多来点菜，少点油就好。', expression: 'thinking' },
  { id: 'm6', at: at(3, 18, 45), type: 'dinner', foods: [{ id: 'rice', servings: 1 }, { id: 'mapo_tofu', servings: 1 }, { id: 'broccoli', servings: 1 }], comment: '辣的香得本喵胡须都翘了。多喝点水，别光顾着过瘾。', expression: 'happy' },
];
const seed = { version: 1, target: 1800, createdAt: Date.now() - 86400000 * 5, meals };

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];

async function makePage(viewport) {
  const context = await browser.newContext({ viewport, locale: 'zh-CN', timezoneId: 'Asia/Shanghai' });
  await context.addInitScript((state) => { localStorage.setItem('fantuan-calorie-state-v1', JSON.stringify(state)); }, seed);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return { context, page };
}

// desktop
{
  const { context, page } = await makePage({ width: 1440, height: 1000 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(out, 'desktop-home-seeded.png'), fullPage: true });
  await page.locator('.desktop-nav [data-tab="diary"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'desktop-diary.png'), fullPage: true });
  await page.locator('.desktop-nav [data-tab="profile"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'desktop-profile.png'), fullPage: true });
  await context.close();
}

// mobile
{
  const { context, page } = await makePage({ width: 390, height: 844 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(out, 'mobile-home-seeded.png'), fullPage: true });

  await page.locator('.hero-actions [data-action="open-sheet"]').click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(out, 'mobile-sheet-pick.png') });

  await page.locator('[data-action="pick-search"]').click();
  await page.waitForTimeout(250);
  await page.locator('#food-search-input').fill('鸡');
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(out, 'mobile-sheet-search.png') });

  await page.locator('#food-search-input').fill('宫保鸡丁');
  await page.locator('.food-row').first().click();
  await page.locator('.food-row').first().click();
  await page.locator('[data-action="search-done"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'mobile-sheet-confirm.png') });
  await page.locator('[data-action="close-sheet"]').click();

  await page.locator('.tabbar [data-tab="diary"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'mobile-diary.png'), fullPage: true });
  await page.locator('.tabbar [data-tab="profile"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'mobile-profile.png'), fullPage: true });
  await page.locator('.tabbar [data-tab="today"]').click();

  await page.locator('.hero-actions [data-action="open-sheet"]').click();
  await page.waitForTimeout(300);
  await page.locator('#photo-album-input').setInputFiles(path.resolve('qa/fixtures/dumplings.jpg'));
  const candidate = page.locator('.candidate').first();
  await candidate.waitFor({ state: 'visible', timeout: 150000 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(out, 'mobile-sheet-recognized.png') });
  await context.close();
}

console.log('errors:', errors.length ? errors : '(none)');
await browser.close();
