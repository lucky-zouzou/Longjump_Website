// Use the loopback production build with the bundled catalog. No form submissions.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';

const origin = new URL(process.env.QA_URL || 'http://127.0.0.1:3297/').origin;
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || 'playwright'
);
const output = resolve(process.env.QA_OUTPUT || 'work/catalog-preview');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
});
try {
  for (const [width, height] of [
    [1206, 590],
    [390, 844],
  ]) {
    const ctx = await browser.newContext({
      baseURL: origin,
      viewport: { width, height },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    let mode = 'normal';
    const hold = Promise.withResolvers();
    const requested = Promise.withResolvers();
    await ctx.route('**/*', async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin || req.method() !== 'GET') return route.abort();
      if (url.pathname.endsWith('/6602-BROWN-M-960.webp')) {
        if (mode === 'slow') {
          requested.resolve();
          await hold.promise;
        } else if (mode !== 'normal') return route.abort();
      }
      if (mode === 'both' && url.pathname.endsWith('/6602-BROWN-M.jpg'))
        return route.abort();
      return route.continue();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const cards = page.locator('.catalog-photo-grid .product-image');
    const box = page.locator('.product-detail-image');
    const close = async () => {
      await page.keyboard.press('Escape');
      await box.waitFor({ state: 'hidden' });
    };
    const open = async (card) => {
      await card.scrollIntoViewIfNeeded();
      const thumb = await card.locator('img').evaluate(async (img) => {
        await img.decode();
        return img.currentSrc;
      });
      await card.click();
      await box.waitFor();
      return thumb;
    };
    const capture = async (name) => {
      const pixels = await box.screenshot({
        scale: 'css',
        animations: 'disabled',
        path: resolve(output, width + '-' + name + '.png'),
      });
      const { channels } = await sharp(pixels).removeAlpha().stats();
      assert.ok(channels[0].stdev > 25, 'blank 6602 preview ' + name);
    };
    await page.goto('/#koleksi', { waitUntil: 'domcontentloaded' });
    await page.locator('.analytics-consent button').first().click();
    const first = cards.filter({
      has: page.getByRole('img', { name: /6602-BROWN-M/ }),
    });
    await page.locator('.catalog-photo-grid .product-save').first().click();
    mode = 'slow';
    const thumb = await open(first);
    try {
      await Promise.race([requested.promise, page.waitForTimeout(4000)]);
      const preview = box.locator('img').first();
      assert.equal(await preview.evaluate((img) => img.currentSrc), thumb);
      assert.equal(await box.locator('img').count(), 2);
      await capture('slow');
    } finally {
      hold.resolve();
    }
    await box
      .locator('img[fetchpriority=high]')
      .evaluate((img) => img.decode());
    await page.waitForFunction(
      () => document.querySelectorAll('.product-detail-image img').length === 1,
    );
    await capture('full');
    await page.screenshot({
      path: resolve(output, width + '-dialog.png'),
      scale: 'css',
    });
    await close();
    for (mode of ['webp', 'both']) {
      // Start with a fresh document so a decoded WebP cannot mask the failure.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page
        .locator('.analytics-preference')
        .waitFor({ state: 'attached' });
      await open(first);
      await page.waitForFunction(
        (expected) => {
          const images = document.querySelectorAll('.product-detail-image img');
          return (
            images.length === 1 &&
            images[0].naturalWidth &&
            images[0].currentSrc.endsWith(expected)
          );
        },
        mode === 'webp' ? '6602-BROWN-M.jpg' : thumb,
      );
      await capture(mode);
      await close();
    }
    mode = 'normal';
    const more = page.locator('.atelier-more button');
    while (await more.count()) await more.click();
    const count = await cards.count();
    assert.equal(count, 50);
    for (const card of await cards.all()) {
      await open(card);
      const full = box.locator('img[fetchpriority=high]');
      await full.evaluate((img) => img.decode());
      const rect = await full.boundingBox();
      assert.ok(
        rect.width > 100 &&
          rect.height > 100 &&
          rect.x >= 0 &&
          rect.x + rect.width <= width + 1,
      );
      await close();
    }
    await open(page.locator('.shop-edit-models button').first());
    await box
      .locator('img[fetchpriority=high]')
      .evaluate((img) => img.decode());
    await page.locator('.product-detail-quote').click();
    await page.locator('.inquiry-dialog').waitFor();
    console.log(
      'PASS',
      width,
      count,
      'products, slow WebP, JPEG fallback, thumbnail fallback, recommendation to inquiry',
    );
    await ctx.close();
  }
} finally {
  await browser.close();
}
