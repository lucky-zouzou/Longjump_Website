// Browser regression against an isolated local website. External traffic is blocked.
// Inquiries are simulated unless the caller explicitly requests local database checks.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = new URL(process.env.QA_URL || 'http://127.0.0.1:3296/').origin;
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || 'playwright'
);
const output = resolve(process.env.QA_OUTPUT || 'work/wholesale-preview');
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
});
const errors = [];
const sent = [];
try {
  const ctx = await browser.newContext({
    baseURL: origin,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  await ctx.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (
      url.pathname === '/api/inquiries' &&
      route.request().method() === 'POST'
    ) {
      sent.push(route.request().postDataJSON());
      if (process.env.QA_ISOLATED_SUBMIT !== 'yes')
        return route.fulfill({
          status: 201,
          json: { reference: 'TEST-LOCAL' },
        });
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url() + ' ' + res.status());
  });
  const on = (sel) => page.locator(sel).first();
  const click = (sel) => on(sel).click();
  const check = async (label, selector = 'html') => {
    const [w, c] = await on(selector).evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
    ]);
    if (w > c + 1) errors.push(label + ' overflow ' + w + '/' + c);
  };
  async function shot(label) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: resolve(output, label + '.png'),
      animations: 'disabled',
    });
  }
  async function visit(path) {
    await page.goto(path, { waitUntil: 'load' });
    await page
      .locator('.analytics-preference, .analytics-consent')
      .first()
      .waitFor({ state: 'attached' });
    if (await on('.analytics-consent').isVisible())
      await click('.analytics-consent button:first-child');
    await page.waitForLoadState('networkidle');
  }
  for (const width of [390, 1440, 320, 768, 1024, 1280]) {
    const height = width === 1440 ? 900 : width === 320 ? 640 : 844;
    await page.setViewportSize({ width, height });
    const capture = width === 390 || width === 1440;
    await visit('/');
    await check('home ' + width);
    assert.equal(await on('.factory-company-location h3').innerText(), 'PT Cipta Bakti Abadi');
    assert.doesNotMatch(await on('#kontak').innerText(), /\p{Script=Han}/u);
    if (capture) await shot('home-' + width);
    await click('.atelier-primary');
    await on('.inquiry-dialog').waitFor();
    assert.ok(await on('#lead-buyer-type button').isVisible());
    await check('buyer types ' + width, '#lead-buyer-type');
    await check(
      'inquiry ' + width,
      '.inquiry-dialog [data-slot=dialog-scroll-area]',
    );
    if (capture) await shot('inquiry-' + width);
    await page.keyboard.press('Escape');
    await on('.inquiry-dialog').waitFor({ state: 'hidden' });
    for (const [name, path] of Object.entries({
      collection: '/#koleksi',
      selection: '/#kemitraan',
      product: '/products/6602-brown-m',
      promo: '/promo/hobo-geometris',
      oem: '/layanan/tas-custom-oem',
      factory: '/layanan/pabrik-tas-yogyakarta',
      grosir: '/layanan/grosir-tas',
      news: '/news',
    })) {
      await visit(path);
      await check(name + ' ' + width);
      if (name === 'collection') {
        const r = await on('#showroom-collection').boundingBox();
        assert(
          r.y >= 0 && r.y < height / 2,
          'collection landing offset ' + width,
        );
      }
      if (capture) await shot(name + '-' + width);
      if (name === 'collection') {
        await click('.catalog-photo-grid .product-image');
        await on('.product-dialog').waitFor();
        await check(
          'product preview ' + width,
          '.product-dialog [data-slot=dialog-scroll-area]',
        );
        assert.match(
          await on('.product-detail-description').textContent(),
          /Pajang tas cokelat/,
        );
        await on('.product-detail-image img[fetchpriority="high"]').evaluate(
          (el) => el.decode(),
        );
        if (capture) await shot('quick-' + width);
        await page.keyboard.press('Escape');
      }
    }
    console.log('Checked', width, errors);
  }
  async function send() {
    await on('#lead-contact').fill('0812 3456 7890');
    await on('#lead-name').fill('Local QA');
    await on('#lead-city').fill('Surabaya');
    await on('.inquiry-consent input').check();
    await click('.lead-request-submit');
    await on('.receipt-number').waitFor();
    assert.ok(await on('.receipt-number').textContent());
    await page.keyboard.press('Escape');
    await on('.inquiry-dialog').waitFor({ state: 'hidden' });
    return sent.at(-1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await visit('/');
  await click('.atelier-primary');
  const selectedType = page.locator('#lead-buyer-type button[aria-pressed="true"]');
  const selectType = (name) =>
    on('#lead-buyer-type').getByRole('button', { name, exact: true }).click();
  assert.equal(await selectedType.count(), 0);
  await selectType('Toko fisik');
  await selectType('Reseller online');
  assert.deepEqual(await selectedType.allTextContents(), ['Reseller online']);
  await selectType('Reseller online');
  assert.equal(await selectedType.count(), 0);
  assert.equal(sent.length, 0);
  await click('.lead-request-submit');
  assert.equal(sent.length, 0);
  await on('#lead-contact').fill('0812 3456 7890');
  await on('#lead-name').fill('Local QA');
  await on('#lead-city').fill('Surabaya');
  await click('.lead-request-submit');
  assert.equal(
    sent.length,
    0,
    'a completed contact still needs explicit consent',
  );
  const empty = await send();
  assert.equal(empty.buyerType, '');
  assert.equal(empty.items.length, 0);
  assert.equal(empty.contact, '+6281234567890');
  assert.match(empty.note, /katalog dan harga/);
  await click('.atelier-contact');
  await selectType('Toko fisik');
  await on('#lead-model').fill('6602 cokelat, 6 pcs');
  await click('.lead-fulfillment button:last-child');
  const restock = await send();
  assert.equal(restock.buyerType, 'Butik / toko');
  assert.match(restock.note, /6602 cokelat, 6 pcs/);
  assert.match(restock.note, /Pengiriman lokal cepat/);
  assert.doesNotMatch(restock.note, /pesan ulang/);
  await visit('/products/6602-brown-m');
  await click('.guide-restock button');
  await selectType('Distributor');
  await on('#lead-model').fill('warna cokelat');
  await click('.contact-label-row button');
  await on('#lead-contact').fill('local-qa@example.test');
  await on('#lead-name').fill('Local QA');
  await on('#lead-city').fill('Surabaya');
  await on('.inquiry-consent input').check();
  await click('.lead-request-submit');
  await on('.receipt-number').waitFor();
  const repeat = sent.at(-1);
  assert.equal(repeat.contactType, 'Email');
  assert.equal(repeat.buyerType, 'Distributor');
  assert.match(repeat.note, /pesan ulang/);
  assert.equal(repeat.items[0].productId, '6602-brown-m');
  await page.keyboard.press('Escape');
  await on('.inquiry-dialog').waitFor({ state: 'hidden' });
  await visit('/products/6602-brown-m');
  await click('.quote-entry .button-primary');
  await click('.inquiry-selection summary');
  await on('.selection-row input').fill('7');
  await click('.continue-selection');
  await page.waitForURL('**/#koleksi');
  await on('.atelier-contact:has-text("Penawaran (1)")').waitFor();
  await click('#oem button');
  await selectType('Brand OEM');
  await on('#lead-note').fill('Tas untuk butik dengan logo sendiri');
  const oem = await send();
  assert.equal(oem.topic, 'OEM & Custom');
  assert.equal(oem.buyerType, 'Brand OEM');
  assert.equal(oem.items.length, 0);
  await on('.atelier-contact:has-text("Penawaran (1)")').waitFor();
  for (const n of [2, 3, 1]) {
    await click('.shop-edit-choices button:nth-child(' + n + ')');
    assert.equal(await page.locator('.shop-edit-models button').count(), 3);
  }
  await click('.shop-edit-looks .text-link');
  assert.match(
    await on('.quote-model-summary').textContent(),
    /6602-BROWN-M × 7/,
  );
  await click('.inquiry-selection summary');
  assert.equal(await page.locator('.selection-row').count(), 3);
  const multi = await send();
  assert.equal(multi.buyerType, '', 'the previous buyer type must reset after success');
  assert.equal(multi.items.length, 3);
  assert.equal(
    String(
      multi.items.find((item) => item.productId === '6602-brown-m').quantity,
    ),
    '7',
  );
  await visit('/promo/hobo-geometris');
  for (const sel of [
    '.hcp-swatches button:nth-child(2)',
    '.hcp-sizes button:last-child',
  ]) {
    for (const pressed of ['true', 'false', 'true']) {
      await click(sel);
      assert.equal(await on(sel).getAttribute('aria-pressed'), pressed);
    }
  }
  await click('.hcp-ctas .hcp-ask');
  await selectType('Reseller online');
  const promo = await send();
  assert.equal(promo.buyerType, 'Reseller / online shop');
  for (const phrase of [
    'GY202601',
    '107.540',
    'Warna:',
    'Ukuran: L',
    'Ongkir belum termasuk',
  ])
    assert.ok(promo.note.includes(phrase), phrase);
  assert.equal(sent.length, 6);
  assert.deepEqual(errors, []);
  console.log(
    'PASS 6 widths x 9 views, consent, catalog without SKU, restock, OEM isolation, cross-page quantities, bundles and promo choices.',
    process.env.QA_ISOLATED_SUBMIT === 'yes'
      ? 'Local receipts'
      : 'Simulated receipts',
  );
} finally {
  await browser.close();
}
