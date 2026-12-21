// Local UI test only. The browser intercepts all /api/inquiries submissions,
// simulates a lost receipt, and never sends production or third-party traffic.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = new URL(process.env.QA_URL || 'http://127.0.0.1:3296').origin;
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || 'playwright'
);
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
});
const output = process.env.QA_OUTPUT;
try {
  if (output) await mkdir(output, { recursive: true });
  const ctx = await browser.newContext({
    baseURL: origin,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  });
  const sent = [];
  await ctx.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/api/inquiries' && request.method() === 'POST') {
      assert.equal(request.headers()['x-lj-references'], '1');
      sent.push(request.postDataJSON());
      if (sent.length === 1) return route.abort('failed');
      return route.fulfill({ status: 201, json: { reference: 'LJ-QA-001' } });
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(7000);
  const el = (selector) => page.locator(selector).first();
  const click = (selector) => el(selector).click();
  const fill = (selector, value) => el(selector).fill(value);
  await page.goto('/');
  assert.equal(
    await page.locator('meta[name="lj-turnstile-sitekey"]').count(),
    0,
    'Run this UI test only in an isolated local instance without a live challenge.',
  );
  await el('.analytics-consent, .analytics-preference').waitFor({
    state: 'attached',
  });
  if (await el('.analytics-consent').isVisible())
    await click('.analytics-consent button:first-child');
  await click('#oem button');
  await fill('#lead-contact', '0812 3456 7890');
  await fill('#lead-name', 'QA');
  await fill('#lead-city', 'Bogor');
  await fill('#lead-note', 'Tas kanvas warna krem dengan bordir logo toko');
  await el('.inquiry-consent input').check();
  await click('.oem-disclosure summary');
  await el('#oem-bagType').selectOption('Tote bag');
  await el('#oem-projectStage').selectOption('Desain sendiri');
  await el('#oem-sample').selectOption('Ingin sampel');
  await fill('#lead-quantity', '150');
  await fill('#lead-timeline', 'Mei');
  await fill('#oem-budget', '12.34');
  await click('.lead-request-submit');
  assert.equal(sent.length, 0, 'invalid budget');
  await fill('#oem-budget', '150.000');
  const upload = (files) => el('#oem-files').setInputFiles(files);
  const bad = {
    name: 'invalid.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not a photo'),
  };
  await upload([bad]);
  await el('#oem-dismiss').waitFor();
  await click('.lead-request-submit');
  assert.equal(sent.length, 0, 'an undecodable file cannot silently submit');
  await click('#oem-dismiss');
  await upload([bad, bad, bad, bad]);
  await el('#oem-dismiss').waitFor();
  assert.equal(await page.locator('.oem-previews img').count(), 0);
  await click('#oem-dismiss');

  // Generate three different, sufficiently detailed fixtures in memory.
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1312;
    canvas.height = 1344;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = i % 183;
      pixels.data[i + 1] = i % 233;
      pixels.data[i + 2] = i % 123;
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    return ['jpeg', 'webp', 'png'].map((format, index) => {
      context.fillStyle = ['#5a4323', '#f2dbad', '#6c7a52'][index];
      context.fillRect(150, 240, 950, 760);
      return canvas.toDataURL('image/' + format).split(',')[1];
    });
  });
  const fixtures = encoded.map((data, i) => ({
    name: 'sensitive-design-' + i + '.' + ['jpeg', 'webp', 'png'][i],
    mimeType: 'image/' + ['jpeg', 'webp', 'png'][i],
    buffer: Buffer.from(data, 'base64'),
  }));
  await upload(fixtures);
  await el('.oem-previews li:nth-child(3)').waitFor();
  await click('.oem-previews li:nth-child(2) button');
  assert.equal(await page.locator('.oem-previews img').count(), 2);
  await upload([fixtures[1]]);
  await el('.oem-previews li:nth-child(3)').waitFor();
  await page.locator('.oem-previews img').evaluateAll(async (imgs) => {
    await Promise.all(imgs.map((i) => i.decode()));
    if (imgs.some((i) => !i.src.startsWith('blob:')))
      throw new Error('Preview source');
  });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
    const overflow = await el(
      '.inquiry-dialog [data-slot=dialog-scroll-area]',
    ).evaluate((node) => node.scrollWidth - node.clientWidth);
    assert.ok(overflow <= 1, 'horizontal overflow at ' + width);
    if (output && [390, 1440].includes(width)) {
      await el('.oem-previews').evaluate((node) =>
        node.scrollIntoView({ block: 'center' }),
      );
      await page.screenshot({
        path: resolve(output, 'oem-test-' + width + '.png'),
        animations: 'disabled',
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await click('.inquiry-topic label:first-of-type');
  assert.equal(await el('#lead-quantity').inputValue(), '');
  assert.equal(await el('#lead-timeline').inputValue(), '');
  assert.equal(await el('#lead-note').inputValue(), '');
  assert.equal(await page.locator('.oem-previews img').count(), 0);
  await click('.inquiry-topic label:last-of-type');
  await el('.oem-previews li:nth-child(3)').waitFor();
  assert.equal(await el('#lead-quantity').inputValue(), '150');
  assert.equal(await el('#lead-timeline').inputValue(), 'Mei');
  const link = await el('.inquiry-direct-chat').getAttribute('href');
  assert.equal(new URL(link).search, '');
  await click('.lead-request-submit');
  await el('.copy-status.inquiry-error').waitFor();
  assert.equal(sent.length, 1);
  assert.equal(await page.locator('.oem-previews img').count(), 3);
  await click('.lead-request-submit');
  await el('.receipt-number').waitFor();
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[1], sent[0]);
  assert.equal(sent[1].topic, 'OEM & Custom');
  assert.deepEqual(sent[1].items, []);
  assert.equal(sent[1].quantity, '150');
  assert.equal(sent[1].timeline, 'Mei');
  assert.deepEqual(sent[1].oem, {
    bagType: 'Tote bag',
    projectStage: 'Desain sendiri',
    sample: 'Ingin sampel',
    budgetIdr: '150000',
  });
  const bytes = Buffer.byteLength(JSON.stringify(sent[1]));
  assert.ok(bytes < 850 * 1024);
  assert.equal(sent[1].oemImages.length, 3);
  for (const [i, item] of sent[1].oemImages.entries()) {
    const image = Buffer.from(item.base64, 'base64');
    assert.equal(item.name, 'referensi-' + (i + 1) + '.jpg');
    assert.ok(image.length <= 180 * 1024);
    assert.equal(image.readUInt16BE(0), 0xffd8);
  }
  assert.equal(
    new URL(await el('.inquiry-success a.button').getAttribute('href')).search,
    '',
  );
  const text = await el('.inquiry-success a.button').evaluate((node) => {
    let url;
    window.open = (value) => {
      url = value;
      return null;
    };
    node.click();
    return new URL(url).searchParams.get('text');
  });
  assert.match(text, /LJ-QA-001/);
  assert.match(text, /Rp150\.000/);
  assert.doesNotMatch(text, /base64|sensitive-design|referensi-/);
  assert.doesNotMatch(
    await page.evaluate(() => JSON.stringify(localStorage)),
    /sensitive-design|referensi-|bordir logo toko|0812 3456/,
  );
  await click('.inquiry-success button');
  assert.equal(await page.locator('.oem-previews img').count(), 0);
  assert.equal(await el('#lead-note').inputValue(), '');
  assert.equal(await el('#oem-budget').inputValue(), '');
  assert.deepEqual(errors, []);
  console.log(
    'OEM UI passed: image compression, removal, errors, topic isolation, retry, WhatsApp privacy, 4 widths.',
    bytes,
    'bytes.',
  );
} finally {
  await browser.close();
}
