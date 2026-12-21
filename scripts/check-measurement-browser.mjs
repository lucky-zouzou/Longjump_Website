// Run only on a loopback build with GOOGLE_SITE_VERIFICATION and
// MICROSOFT_CLARITY_PROJECT_ID provided at server startup. All vendor
// requests are mocked or blocked and no forms are submitted.
import assert from 'node:assert/strict';
const origin = new URL(process.env.QA_URL || 'http://127.0.0.1:3296/').origin;
assert(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE_PATH || 'playwright'
);
const browser = await chromium.launch({
  headless: true,
  channel: process.env.BROWSER_CHANNEL || 'chrome',
});
const tags = [];
const internal = [];
const inquiries = [];
try {
  const ctx = await browser.newContext({
    baseURL: origin,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  });
  await ctx.route('**/*', (route) => {
    const req = route.request();
    const u = new URL(req.url());
    if (
      u.origin === 'https://www.clarity.ms' &&
      u.pathname.startsWith('/tag/')
    ) {
      tags.push(u.pathname);
      return route.fulfill({
        contentType: 'application/javascript',
        body: 'window.measurementCalls = [...(window.clarity.q || [])]; window.clarity = (...args) => window.measurementCalls.push(args);',
      });
    }

    if (
      u.origin === 'https://challenges.cloudflare.com' &&
      u.pathname === '/turnstile/v0/api.js'
    ) {
      return route.fulfill({
        contentType: 'application/javascript',
        body: 'window.turnstile = { render(el,options){window.currentWidget=options; options.callback(options.action+"-"+(++window.challengeCount|| (window.challengeCount=1))); return "mock";}, remove(){} };',
      });
    }
    if (u.origin !== origin) return route.abort();
    if (u.pathname === '/api/inquiries' && req.method() === 'POST') {
      inquiries.push(req.postDataJSON());
      return inquiries.length === 1
        ? route.fulfill({
            status: 403,
            json: { error: 'Silakan verifikasi lagi.' },
          })
        : route.fulfill({
            status: 201,
            json: { reference: 'LJ-20300501-123456789ABC' },
          });
    }
    if (u.pathname === '/api/public/analytics') {
      internal.push(req.postDataJSON());
      return route.fulfill({ json: { saved: true } });
    }
    return req.method() === 'GET' ? route.continue() : route.abort();
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const banner = p.locator('.analytics-consent');
  const preference = p.locator('.analytics-preference');
  const response = await p.goto('/');
  assert.equal(response.status(), 200);
  const head = (await response.text()).split('</head>')[0];
  const tagsInHead =
    head.match(/<meta\b[^>]*name="google-site-verification"[^>]*>/g) || [];
  assert.equal(tagsInHead.length, 1);
  assert.match(tagsInHead[0], /content="[a-zA-Z0-9_-]{12,256}"/);
  assert.match(head, /id="google-tag-manager"/);
  await banner.waitFor();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    const ok = await banner.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return (
        b.left >= 0 &&
        b.right <= innerWidth + 1 &&
        el.scrollWidth <= el.clientWidth + 1
      );
    });
    assert.ok(ok, 'consent banner fits ' + width);
  }
  assert.deepEqual([tags.length, internal.length], [0, 0]);
  await p.setViewportSize({ width: 390, height: 844 });
  await banner.getByText('Hanya internal').click();
  await preference.waitFor();
  await p.waitForFunction(
    () => !!sessionStorage.getItem('lj.analytics.session'),
  );
  assert.equal(tags.length, 0);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const dock = p.locator('.wholesale-contact-dock[data-past-hero="true"]');
  await dock.waitFor();
  assert.ok(
    (await preference.evaluate((el) => el.getBoundingClientRect().bottom)) <=
      (await dock.evaluate((el) => el.getBoundingClientRect().top)),
    'privacy control clears the mobile inquiry bar',
  );
  await preference.click();
  await banner.getByText('Izinkan semua').click();
  await p.setViewportSize({ width: 1440, height: 800 });
  await p.waitForFunction(() => window.measurementCalls?.length > 0);
  assert.equal(tags.length, 1);
  assert.deepEqual(await p.evaluate(() => window.measurementCalls[0]), [
    'consentv2',
    { ad_Storage: 'denied', analytics_Storage: 'granted' },
  ]);
  await p.locator('.atelier-primary').first().click();
  await p.locator('.inquiry-dialog[data-clarity-mask="true"]').waitFor();
  await p
    .locator('.inquiry-dialog')
    .getByText('OEM & Custom', { exact: true })
    .first()
    .click();
  await p.waitForFunction(() =>
    window.measurementCalls.some((c) => c[1] === 'inquiry_oem_open'),
  );
  if (await p.locator('meta[name="lj-turnstile-sitekey"]').count()) {
    await p.waitForFunction(() => window.currentWidget?.action === 'inquiry');
    await p.evaluate(() => window.currentWidget['expired-callback']());
    assert.ok(await p.locator('.lead-request-submit').isDisabled());
    await p
      .locator('.inquiry-dialog')
      .getByRole('button', { name: 'Coba lagi', exact: true })
      .click();
    await p.locator('#lead-contact').fill('0812 3456 7890');
    await p.locator('#lead-name').fill('Local QA');
    await p.locator('#lead-city').fill('Bandung');
    await p.locator('#lead-note').fill('Contoh bordir untuk toko kami');
    await p.locator('.inquiry-consent input').check();
    await p.locator('.lead-request-submit').click();
    await p.getByText('Silakan verifikasi lagi.').first().waitFor();
    assert.equal(
      await p.evaluate(() =>
        window.dataLayer.some((e) => e.event === 'lj_inquiry_saved'),
      ),
      false,
    );
    await p.locator('.lead-request-submit').click();
    await p.locator('.receipt-number').waitFor();
    assert.equal(inquiries.length, 2);
    assert.equal(inquiries[0].requestKey, inquiries[1].requestKey);
    assert.match(inquiries[1].turnstileToken, /^inquiry-/);
    assert.notEqual(inquiries[0].turnstileToken, inquiries[1].turnstileToken);
    const events = await p.evaluate(() => window.measurementCalls);
    assert.deepEqual(
      events
        .filter((c) => c[0] === 'event')
        .slice(-4)
        .map((c) => c[1]),
      [
        'inquiry_oem_submit',
        'inquiry_oem_error',
        'inquiry_oem_submit',
        'inquiry_oem_success',
      ],
    );
    assert.doesNotMatch(
      JSON.stringify(events),
      /0812|Local QA|Bandung|bordir|LJ-20300501/,
    );
    await p.waitForFunction(() =>
      window.dataLayer.some((e) => e.event === 'lj_inquiry_saved'),
    );
    const actions = await p.evaluate(() =>
      window.dataLayer.filter((e) => e.event === 'lj_inquiry_saved'),
    );
    assert.equal(actions.length, 1);
    assert.equal(actions[0].inquiry_type, 'oem');
    assert.match(actions[0].transaction_id, /^lj_[a-f0-9]{32}$/);
    assert.doesNotMatch(
      JSON.stringify(actions),
      /Local QA|Bandung|bordir|LJ-20300501/,
    );
    await p.evaluate(() => {
      window.open = () => null;
    });
    await p.locator('.inquiry-success a').click();
    assert.deepEqual(await p.evaluate(() => window.dataLayer.at(-1)), {
      event: 'lj_whatsapp_click',
      inquiry_type: null,
      transaction_id: null,
    });
  }
  await p.keyboard.press('Escape');
  await p.locator('.inquiry-dialog').waitFor({ state: 'hidden' });
  const other = await ctx.newPage();
  await other.goto('/privasi');
  await other.waitForFunction(() => window.measurementCalls?.length > 0);
  await preference.click();
  await banner.getByText('Tolak').click();
  for (const tab of [p, other]) {
    await tab.waitForFunction(
      () => window.measurementCalls?.at(-1)?.[0] === 'stop',
    );
    assert.deepEqual(
      await tab.evaluate(() => window.measurementCalls.slice(-2)),
      [
        ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
        ['stop'],
      ],
    );
    assert.equal(
      await tab.evaluate(() => sessionStorage.getItem('lj.analytics.session')),
      null,
    );
  }
  await other.close();
  const n = tags.length;
  await p.reload();
  await preference.waitFor();
  assert.equal(tags.length, n);
  await p.goto('/?email=private%40example.test');
  await preference.click();
  await banner.getByText('Izinkan semua').click();
  await preference.waitFor();
  assert.equal(tags.length, n);
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
  );
  await p.goto('/');
  await preference.waitFor();
  assert.match(await preference.innerText(), /browser/);
  assert.equal(tags.length, n);
  assert.ok(internal.length > 0);
  assert.ok(!JSON.stringify(internal).includes('example.test'));
  console.log(
    'PASS server-rendered Search Console tag, GTM, consent banner at 5 widths, internal-only, mocked Clarity, masked inquiry, OEM event, cross-tab withdrawal, privacy filter, GPC',
  );
} finally {
  await browser.close();
}
