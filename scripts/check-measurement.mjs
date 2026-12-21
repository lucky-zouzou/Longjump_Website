import { strict as assert } from 'node:assert';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { publicCompose } from './prepare-public-config.mjs';
import { publicMeasurement } from '../server/measurement.mjs';
import {
  consentKey,
  clarityKey,
  isStorefront,
  permittedPage,
  readConsent,
  saveConsent,
  syncClarity,
  trackInquiry,
  trackOutbound,
  trackSavedInquiry,
  visitCampaign,
} from '../components/clarity-events.ts';

const base = 'https://loongjump.com/';
const project = 'qapreview01';
const quoteEvent = '获取报价Minta Penawaran';

await test('the legacy GTM click selector cannot record a submission attempt', () => {
  const ui = readFileSync(
    new URL('../components/inquiry-dialog.tsx', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(ui, /button button-primary inquiry-submit/);
  assert.match(ui, /lead-request-submit/);
});

await test('only identify the two tagged paid landing pages in the first-party report', () => {
  const baseQuery = '?utm_source=google&utm_medium=cpc&utm_campaign=';
  for (const name of ['grosir', 'oem']) {
    const search = baseQuery + 'lj_' + name + '_exact&gclid=test123';
    assert.equal(visitCampaign(search), 'google.' + name + '_exact');
    assert.ok(
      permittedPage(base + search, 'https://www.google.com/', true, true),
    );
  }
  assert.equal(visitCampaign(baseQuery + 'another-campaign'), 'google');
  assert.equal(
    visitCampaign('?utm_source=google&utm_campaign=lj_oem_exact'),
    'google',
  );
  assert.equal(
    visitCampaign('?utm_source=other&utm_medium=cpc&utm_campaign=lj_oem_exact'),
    'other',
  );
  assert.equal(visitCampaign('?utm_source=someone%40example.com'), '');
  assert.equal(visitCampaign('?gclid=test123'), '');
});

await test('Google action opt-in, saved receipts, safe retries and distinct outbound clicks', async () => {
  const previous = new Map();
  const values = new Map();
  const session = new Map();
  const storage = (items) => ({
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
  });
  const page = new URL(base);
  const browser = {};
  const layer = [];
  const host = { dataLayer: layer };
  const mocks = {
    window: host,
    navigator: browser,
    document: { referrer: 'https://www.google.com/' },
    location: page,
    localStorage: storage(values),
    sessionStorage: storage(session),
  };
  const receipt = 'LJ-20300501-ABCDEF123456';
  const success = () => trackSavedInquiry(receipt, 'Grosir');
  const wa = new URL('https://wa.me/6212345?text=confidential');
  const click = () => trackOutbound(wa, '6212345');
  try {
    for (const [key, value] of Object.entries(mocks)) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { value, configurable: true });
    }
    await success();
    values.set(consentKey, 'yes');
    values.set(clarityKey, 'yes');
    await success();
    click();
    saveConsent('internal', true);
    await success();
    click();
    saveConsent('both', true, true);
    browser.globalPrivacyControl = true;
    await success();
    click();
    browser.globalPrivacyControl = false;
    browser.doNotTrack = '1';
    await success();
    browser.doNotTrack = '0';
    for (const path of [
      'manage/',
      '?email=secret',
      '?gad_source=token',
      '#access',
    ]) {
      page.href = base + path;
      await success();
      click();
    }
    page.href = base + '?gad_source=1&gad_campaignid=123&gclid=abc#koleksi';
    assert.equal(
      permittedPage(page.href, '', true),
      false,
      'Clarity mask stays strict',
    );
    await trackSavedInquiry('untrusted@example.test', 'Grosir');
    await trackSavedInquiry(receipt, 'private text');
    trackOutbound(
      new URL('https://admin.loongjump.com/distributor'),
      '6212345',
    );
    trackOutbound(new URL('https://wa.me/7299999'), '6212345');
    const delayed = success();
    saveConsent('no', true);
    await delayed;
    assert.deepEqual(layer, []);
    assert.equal(session.size, 0);
    saveConsent('both', true, true);
    await Promise.all([success(), success()]);
    await success();
    assert.equal(layer.length, 2);
    const id = layer[0].transaction_id;
    assert.match(id, /^lj_[a-f0-9]{32}$/);
    assert.deepEqual(layer[0], {
      event: 'lj_inquiry_saved',
      inquiry_type: 'wholesale',
      transaction_id: id,
    });
    assert.equal(
      Object.prototype.toString.call(layer[1]),
      '[object Arguments]',
    );
    assert.deepEqual(Array.from(layer[1]), [
      'event',
      quoteEvent,
      {
        send_to: 'G-53FBQR02YH',
        transaction_id: id,
        inquiry_type: 'wholesale',
      },
    ]);
    assert.equal(session.size, 1);
    const reloaded =
      await import('../components/clarity-events.ts?test=reload');
    await reloaded.trackSavedInquiry(receipt, 'Grosir');
    assert.equal(layer.length, 2, 'same tab reload');
    click();
    trackOutbound(
      new URL('https://admin.loongjump.com/distributor/apply?token=secret'),
      null,
    );
    assert.deepEqual(layer.slice(2), [
      { event: 'lj_whatsapp_click', inquiry_type: null, transaction_id: null },
      {
        event: 'lj_distributor_click',
        inquiry_type: null,
        transaction_id: null,
      },
    ]);
    saveConsent('internal', false, true);
    sessionStorage.getItem = sessionStorage.setItem = () => {
      throw Error('storage blocked');
    };
    const oem = () =>
      trackSavedInquiry('LJ-20300501-123456789ABC', 'OEM & Custom');
    await oem();
    await oem();
    assert.equal(layer.length, 6);
    assert.equal(layer.at(-2).inquiry_type, 'oem');
    assert.notEqual(layer.at(-2).transaction_id, id);
    assert.deepEqual(Array.from(layer.at(-1)), [
      'event',
      quoteEvent,
      {
        send_to: 'G-53FBQR02YH',
        transaction_id: layer.at(-2).transaction_id,
        inquiry_type: 'oem',
      },
    ]);
    page.href = 'http://localhost:3296/';
    await trackSavedInquiry('LJ-20300501-123456789ABD', 'Grosir');
    assert.equal(
      layer.length,
      7,
      'no production GA4 command on preview origins',
    );
    assert.equal(layer.at(-1).event, 'lj_inquiry_saved');
    page.href = base;
    assert.doesNotMatch(
      JSON.stringify(layer),
      /LJ-|6212345|secret|confidential|token|wa\.me|gclid/,
    );
    host.dataLayer = {
      push() {
        throw Error('broken tag');
      },
    };
    await trackSavedInquiry('LJ-20300501-FFFFFFFFFFFF', 'Grosir');
    click();
    host.dataLayer = layer;
    saveConsent('no', false);
    click();
    assert.equal(layer.length, 7);
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

await test('public deployment variables, private key isolation and URL mask delay', () => {
  const source = readFileSync(
    new URL('../compose.yaml', import.meta.url),
    'utf8',
  );
  const at = '2030-05-01T09:00:00Z';
  const settings = {
    GOOGLE_SITE_VERIFICATION: 'example_only_token',
    MICROSOFT_CLARITY_PROJECT_ID: project,
    MICROSOFT_CLARITY_MASKED_AD_URLS: at,
    TURNSTILE_SECRET_KEY: 'must-not-be-in-compose',
  };
  const rendered = publicCompose(source, settings);
  assert.equal(publicCompose(source, {}), source);
  assert.ok(
    rendered.includes('${GOOGLE_SITE_VERIFICATION-example_only_token}'),
  );
  assert.ok(rendered.includes('${MICROSOFT_CLARITY_PROJECT_ID-qapreview01}'));
  assert.ok(
    rendered.includes('${MICROSOFT_CLARITY_MASKED_AD_URLS-' + at + '}'),
  );
  assert.ok(!rendered.includes(settings.TURNSTILE_SECRET_KEY));
  assert.equal(
    publicMeasurement(settings, Date.parse(at) - 1).maskedAdUrls,
    false,
  );
  assert.equal(publicMeasurement(settings, Date.parse(at)).maskedAdUrls, true);
  for (const key of [
    'MICROSOFT_CLARITY_PROJECT_ID',
    'GOOGLE_SITE_VERIFICATION',
    'MICROSOFT_CLARITY_MASKED_AD_URLS',
  ]) {
    assert.throws(() => publicCompose(source, { [key]: 'x\nINJECT=1' }));
  }
  assert.throws(() =>
    publicCompose(source, {
      MICROSOFT_CLARITY_MASKED_AD_URLS: '2030-02-31T09:00:00Z',
    }),
  );
});

await test('only safe public verification and project values leave the runtime', () => {
  const disabled = { verification: '', projectId: '', maskedAdUrls: false };
  assert.deepEqual(publicMeasurement({}), disabled);
  assert.deepEqual(
    publicMeasurement({
      GOOGLE_SITE_VERIFICATION: '<meta name="google-site-verification">',
      MICROSOFT_CLARITY_PROJECT_ID: 'unsafe/path',
      MICROSOFT_CLARITY_MASKED_AD_URLS: 'yes',
      TURNSTILE_SECRET_KEY: 'do not return',
    }),
    disabled,
  );
  const env = {
    GOOGLE_SITE_VERIFICATION: ' google-site-verification=sample_Site-Token ',
    MICROSOFT_CLARITY_PROJECT_ID: project,
    MICROSOFT_CLARITY_MASKED_AD_URLS: '1',
    TURNSTILE_SECRET_KEY: 'do not return',
  };
  assert.deepEqual(publicMeasurement(env), {
    verification: 'sample_Site-Token',
    projectId: project,
    maskedAdUrls: true,
  });
});

await test('public routes only, URL and referring-page filters default to private', () => {
  for (const path of [
    '/',
    '/products/6602-brown-m',
    '/promo/hobo-geometris',
    '/news/story1',
    '/layanan/tas-custom-oem',
  ]) {
    assert.ok(isStorefront(path));
    assert.ok(
      permittedPage(base.slice(0, -1) + path, 'https://google.com/', false),
    );
  }
  for (const path of [
    'manage/',
    'sales',
    'signin-with-chatgpt',
    'callback',
    'api/inquiries',
    'unknown',
    '#token',
    '?email=user%40example.test',
    '?utm_source=google&phone=123',
    '?%75tm_source=google',
    '?utm_term=name%40example.test',
  ]) {
    assert.equal(permittedPage(base + path, '', true), false, path);
    assert.equal(permittedPage(base, base + path, true), false, path);
  }
  const campaign =
    base + '?gclid=Example01&utm_medium=cpc&utm_source=google#koleksi';
  assert.equal(permittedPage(campaign, '', false), false);
  assert.equal(permittedPage(base, campaign, false), false);
  assert.ok(permittedPage(campaign, '', true));
  assert.ok(permittedPage(base + '#oem', base + '#koleksi', false));
});

await test('prior internal consent, opt-out signals, script lifecycle, event allowlist and withdrawal', () => {
  const previous = new Map();
  const installed = new Set();
  const values = new Map();
  const browser = {};
  const host = {};
  const page = new URL(base);
  const doc = {
    referrer: '',
    cookie: '_clck=1',
    createElement(kind) {
      assert.equal(kind, 'script');
      return {
        remove() {
          installed.delete(this);
        },
      };
    },
    head: {
      appendChild(script) {
        installed.add(script);
      },
    },
  };
  const storage = {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
  const mocks = {
    window: host,
    navigator: browser,
    localStorage: storage,
    location: page,
    document: doc,
  };
  try {
    for (const [key, value] of Object.entries(mocks)) {
      previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
      Object.defineProperty(globalThis, key, { value, configurable: true });
    }
    values.set(consentKey, 'yes');
    assert.equal(readConsent(false), 'internal');
    assert.equal(readConsent(true), null);
    syncClarity(project, true, false);
    assert.equal(installed.size, 0);
    saveConsent('internal', true);
    assert.equal(values.get(clarityKey), 'no');
    syncClarity(project, true, false);
    assert.equal(installed.size, 0);
    saveConsent('both', true);
    assert.equal(readConsent(true), 'both');
    browser.doNotTrack = '1';
    syncClarity(project, true, false);
    assert.equal(installed.size, 0);
    browser.doNotTrack = '0';
    browser.globalPrivacyControl = true;
    assert.equal(readConsent(true), 'browser');
    syncClarity(project, true, false);
    assert.equal(installed.size, 0);
    browser.globalPrivacyControl = false;
    syncClarity('', true, false);
    assert.equal(installed.size, 0);
    syncClarity(project, true, false);
    syncClarity(project, true, false);
    assert.equal(installed.size, 1);
    const script = [...installed][0];
    assert.equal(script.src, 'https://www.clarity.ms/tag/' + project);
    assert.equal(script.referrerPolicy, 'no-referrer');
    assert.deepEqual(host.clarity.q, [
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
    ]);
    const dispatched = [];
    host.clarity = (...args) => dispatched.push(args);
    trackInquiry('open', 'OEM & Custom');
    trackInquiry('success', 'Grosir');
    trackInquiry('ignore user data', 'Grosir');
    trackInquiry('submit', 'ignore user data');
    assert.deepEqual(dispatched, [
      ['event', 'inquiry_oem_open'],
      ['event', 'inquiry_wholesale_success'],
    ]);
    saveConsent('no', true);
    syncClarity(project, false, false);
    trackInquiry('open', 'OEM & Custom');
    assert.deepEqual(dispatched.slice(2), [
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
      ['stop'],
    ]);
    assert.equal(installed.size, 0);
    saveConsent('both', true);
    syncClarity(project, true, false);
    trackInquiry('error', 'Grosir');
    assert.equal(host.clarity.q.length, 2);
    saveConsent('internal', true);
    syncClarity(project, false, false);
    assert.deepEqual(host.clarity.q, [
      ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
      ['stop'],
    ]);
    assert.equal(installed.size, 0);
    storage.getItem = () => {
      throw Error('storage unavailable');
    };
    assert.equal(readConsent(true), 'no');
  } finally {
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
