import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
});

function expectNoUnexpectedErrors(): void {
  // A failed favicon or a cancelled fetch in an offline test is not an app error.
  const meaningful = errors.filter((e) => !/favicon|content-length|Failed to load resource: net::ERR_INTERNET_DISCONNECTED/i.test(e));
  expect(meaningful).toEqual([]);
}

async function openManualSearch(page: Page): Promise<void> {
  await page.locator('.hero-actions [data-action="open-sheet"]').click();
  await expect(page.locator('#sheet-title')).toHaveText('记一餐');
  await page.locator('[data-action="pick-search"]').click();
  await expect(page.locator('#sheet-title')).toHaveText('搜一道食物');
}

test.describe('mobile core flow', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('manual meal: search, portion, save, persistence, diary, delete', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#today-title')).toContainText('今天还能吃');
    await expect(page.locator('.hero-big')).toHaveText('1,800');
    await expect(page.locator('.empty-card')).toBeVisible();

    await openManualSearch(page);
    await page.locator('#food-search-input').fill('番茄炒蛋');
    await expect(page.locator('.food-row')).toHaveCount(1);
    await page.locator('.food-row').click();
    await expect(page.locator('.search-clear')).toBeVisible();
    await page.locator('.search-clear').click();
    await expect(page.locator('#food-search-input')).toHaveValue('');
    await page.locator('.cat-chips [data-cat="主食"]').click();
    await page.locator('.food-row', { hasText: '白米饭' }).click();
    await expect(page.locator('#search-footer .footer-sum')).toContainText('已选 2 项');
    await expect(page.locator('#search-footer .footer-sum')).toContainText('348 大卡');

    await page.locator('[data-action="search-done"]').click();
    await expect(page.locator('#sheet-title')).toHaveText('确认这一餐');
    await expect(page.locator('.confirm-row')).toHaveCount(2);
    await expect(page.locator('.confirm-kcal')).toContainText('348');

    const tomatoRow = page.locator('.confirm-row', { hasText: '番茄炒蛋' });
    await tomatoRow.locator('[data-action="portion"][data-delta="0.5"]').click();
    await expect(page.locator('.confirm-kcal')).toContainText('435');
    await expect(page.locator('.confirm-row', { hasText: '番茄炒蛋' })).toContainText('1.5 份');

    await page.locator('[data-action="set-meal-type"][data-type="dinner"]').click();
    await expect(page.locator('[data-action="set-meal-type"][data-type="dinner"]')).toHaveClass(/is-active/);

    await page.locator('[data-action="save-meal"]').click();
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page.locator('.hero-big')).toHaveText('1,365');
    await expect(page.locator('.meal-card')).toHaveCount(1);
    await expect(page.locator('.meal-card')).toContainText('番茄炒蛋 ×1.5');
    await expect(page.locator('.meal-card')).toContainText('白米饭');
    await expect(page.locator('.meal-card')).toContainText('晚餐');

    await page.reload();
    await expect(page.locator('.hero-big')).toHaveText('1,365');
    await expect(page.locator('.meal-card')).toHaveCount(1);

    await page.locator('.tabbar [data-tab="diary"]').click();
    await expect(page.locator('.page-heading h1')).toContainText('每一顿都算数');
    await expect(page.locator('.diary-row')).toHaveCount(1);
    await expect(page.locator('.day-heading h3')).toContainText('今天');
    await expect(page.locator('.day-heading')).toContainText('435 大卡');

    await page.locator('.diary-row [data-action="ask-delete-meal"]').click();
    await expect(page.locator('#dialog-title')).toHaveText('删掉这一餐？');
    await page.locator('[data-action="dialog-cancel"]').click();
    await expect(page.locator('.diary-row')).toHaveCount(1);
    await page.locator('.diary-row [data-action="ask-delete-meal"]').click();
    await page.locator('[data-action="dialog-confirm"]').click();
    await expect(page.locator('.empty-card')).toBeVisible();
    expectNoUnexpectedErrors();
  });

  test('quick add opens the confirm step directly; sheet can be closed with Escape', async ({ page }) => {
    await page.goto('/');
    await page.locator('.home-main .quick-row .quick-chip').first().click();
    await expect(page.locator('#sheet-title')).toHaveText('确认这一餐');
    await expect(page.locator('.confirm-row')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page.locator('.meal-card')).toHaveCount(0);
    expectNoUnexpectedErrors();
  });

  test('320px layout has no horizontal page overflow across tabs and sheets', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/');
    const noOverflow = async () => {
      const sizes = await page.evaluate(() => ({ client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
      expect(sizes.scroll).toBeLessThanOrEqual(sizes.client + 1);
    };
    await noOverflow();
    await page.locator('.tabbar [data-tab="diary"]').click();
    await noOverflow();
    await page.locator('.tabbar [data-tab="profile"]').click();
    await noOverflow();
    await page.locator('.tabbar [data-action="open-sheet"]').click();
    await noOverflow();
    await page.locator('[data-action="pick-search"]').click();
    await noOverflow();
    await page.locator('#food-search-input').fill('鸡');
    await noOverflow();
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet')).toHaveCount(0);
    expectNoUnexpectedErrors();
  });
});

test.describe('profile, data portability and desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('target editing, export, safe import and clear all', async ({ page }) => {
    await page.goto('/');
    await page.locator('.home-main .quick-row .quick-chip').first().click();
    await expect(page.locator('#sheet-title')).toHaveText('确认这一餐');
    await page.locator('[data-action="save-meal"]').click();
    await expect(page.locator('.hero-big')).toHaveText('1,626');

    await page.locator('.desktop-nav [data-tab="profile"]').click();
    await expect(page.locator('.profile-hero')).toBeVisible();
    await expect(page.locator('.target-value strong')).toHaveText('1,800');
    await page.locator('[data-action="target-adjust"][data-delta="50"]').click();
    await expect(page.locator('.target-value strong')).toHaveText('1,850');
    await page.locator('[data-action="target-set"][data-value="1500"]').click();
    await expect(page.locator('.target-value strong')).toHaveText('1,500');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('[data-action="export"]').click();
    const download = await downloadPromise;
    const filePath = await download.path();
    expect(filePath).toBeTruthy();
    const backup = JSON.parse(await readFile(filePath!, 'utf8'));
    expect(backup.app).toBe('fantuan-calorie');
    expect(backup.target).toBe(1500);
    expect(backup.meals).toHaveLength(1);

    // A malformed file must not destroy the existing state.
    await page.locator('#import-input').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{oops') });
    await expect(page.locator('.toast')).toContainText('不是有效的 JSON');
    await expect(page.locator('.target-value strong')).toHaveText('1,500');
    await page.keyboard.press('Escape');

    const imported = {
      app: 'fantuan-calorie',
      target: 2100,
      createdAt: Date.now(),
      meals: [{
        id: 'imported-meal-1',
        at: Date.now(),
        type: 'lunch',
        foods: [{ id: 'rice', servings: 2 }, { id: 'does-not-exist', servings: 1 }],
        comment: '导入的一餐',
        expression: 'happy',
      }],
    };
    await page.locator('#import-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(imported)) });
    await expect(page.locator('.toast')).toContainText('已导入 1 条记录');
    await expect(page.locator('.target-value strong')).toHaveText('2,100');
    await page.locator('.desktop-nav [data-tab="today"]').click();
    await expect(page.locator('.hero-big')).toHaveText('1,752');
    await expect(page.locator('.meal-card')).toContainText('白米饭 ×2');
    await expect(page.locator('.meal-card')).not.toContainText('does-not-exist');

    await page.locator('.desktop-nav [data-tab="profile"]').click();
    await page.locator('[data-action="ask-clear-data"]').click();
    await expect(page.locator('#dialog-title')).toHaveText('清空全部记录？');
    await page.locator('[data-action="dialog-confirm"]').click();
    await expect(page.locator('.toast')).toContainText('已清空');
    await expect(page.locator('.target-value strong')).toHaveText('1,800');
    await page.reload();
    await page.locator('.desktop-nav [data-tab="today"]').click();
    await expect(page.locator('.hero-big')).toHaveText('1,800');
    await expect(page.locator('.meal-card')).toHaveCount(0);
    expectNoUnexpectedErrors();
  });
});

test.describe('on-device photo recognition', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.setTimeout(240_000);

  test('real dish photo yields candidates; non-food photo is rejected gracefully', async ({ page }) => {
    await page.goto('/');
    await page.locator('.hero-actions [data-action="open-sheet"]').click();
    await expect(page.locator('#sheet-title')).toHaveText('记一餐');
    await page.locator('#photo-album-input').setInputFiles(path.resolve('qa/fixtures/mapo-tofu.jpg'));

    // Loading the fp16 vision tower + WASM runtime can take a little while on first use.
    const candidate = page.locator('.candidate', { hasText: '麻婆豆腐' }).first();
    await expect(candidate).toBeVisible({ timeout: 180_000 });
    await expect(page.locator('.candidate').first()).toBeVisible();
    await expect(page.locator('.sheet-body')).toContainText('只是候选，不一定准');
    await candidate.click();
    await expect(page.locator('#sheet-title')).toHaveText('确认这一餐');
    await expect(page.locator('.confirm-row').first()).toContainText('麻婆豆腐');
    await expect(page.locator('.sheet-body')).toContainText('含照片识别结果，已由你确认');
    await page.locator('[data-action="save-meal"]').click();
    await expect(page.locator('.meal-card')).toContainText('麻婆豆腐');
    await expect(page.locator('.meal-card .mini-tag')).toHaveText('识图');

    await page.locator('.hero-actions [data-action="open-sheet"]').click();
    await expect(page.locator('#sheet-title')).toHaveText('记一餐');
    await page.locator('#photo-album-input').setInputFiles(path.resolve('qa/fixtures/cat.jpg'));
    await expect(page.locator('.recognize-state')).toContainText('好像不是吃的', { timeout: 60_000 });
    await page.locator('.recognize-state [data-action="recognized-search"]').click();
    await expect(page.locator('#sheet-title')).toHaveText('搜一道食物');
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet')).toHaveCount(0);
    expectNoUnexpectedErrors();
  });
});

test.describe('installable offline PWA', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('service worker precaches shell; app opens and records a meal offline', async ({ page, context }) => {
    await page.goto('/');
    const swReady = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return { supported: false };
      const registration = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
          window.setTimeout(resolve, 5000);
        });
      }
      const keys = await caches.keys();
      const shell = await caches.open('fantuan-shell-v3');
      return { supported: true, active: Boolean(registration.active), controlled: Boolean(navigator.serviceWorker.controller), keys, entries: (await shell.keys()).length };
    });
    expect(swReady.supported).toBe(true);
    expect(swReady.active).toBe(true);
    expect(swReady.controlled).toBe(true);
    expect(swReady.keys).toContain('fantuan-shell-v3');
    expect(swReady.entries).toBeGreaterThanOrEqual(4);

    const manifest = await page.evaluate(async () => {
      const link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
      if (!link) return null;
      return fetch(link.href).then((r) => r.json());
    });
    expect(manifest?.display).toBe('standalone');
    expect(manifest?.icons?.length).toBeGreaterThanOrEqual(3);
    const iconOk = await page.evaluate(async () => (await fetch('./icons/icon-192.png')).ok);
    expect(iconOk).toBe(true);

    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#today-title')).toContainText('今天还能吃');
    await page.locator('.home-main .quick-row .quick-chip').first().click();
    await expect(page.locator('#sheet-title')).toHaveText('确认这一餐');
    await page.locator('[data-action="save-meal"]').click();
    await expect(page.locator('.meal-card')).toHaveCount(1);
    await expect(page.locator('.hero-big')).toHaveText('1,626');
    await context.setOffline(false);
    expectNoUnexpectedErrors();
  });
});
