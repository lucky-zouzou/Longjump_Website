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
} from '../components/clarity-events.ts';

const base = 'https://loongjump.com/';
const project = 'qapreview01';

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
