// Clarity receives a fixed vocabulary only. The caller never supplies custom
// labels, URLs, IDs, file names, user identifiers or arbitrary event data.
type Stage = 'open' | 'submit' | 'success' | 'error';
type Choice = 'no' | 'internal' | 'both';
type ConsentCommand = [
  'consentv2',
  { ad_Storage: 'denied'; analytics_Storage: 'granted' | 'denied' },
];
type Command = ConsentCommand | ['stop'] | ['event', string];
type Clarity = ((...args: Command) => void) & { q?: Command[] };
declare global {
  interface Window {
    clarity?: Clarity;
  }
}

export const consentKey = 'lj.analytics.consent';
export const clarityKey = 'lj.analytics.clarity.v1';

export function browserOptOut() {
  return (
    navigator.doNotTrack === '1' ||
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl === true
  );
}

export function readConsent(withClarity: boolean): Choice | 'browser' | null {
  if (browserOptOut()) return 'browser';
  try {
    const internal = localStorage.getItem(consentKey);
    if (internal === 'no') return 'no';
    if (internal !== 'yes') return null;
    if (!withClarity) return 'internal';
    const replay = localStorage.getItem(clarityKey);
    // A past opt-in to first-party statistics was not consent to recording.
    return replay === 'yes' ? 'both' : replay === 'no' ? 'internal' : null;
  } catch {
    return 'no';
  }
}

export function saveConsent(choice: Choice, withClarity: boolean): Choice {
  try {
    if (withClarity || choice === 'no')
      localStorage.setItem(clarityKey, choice === 'both' ? 'yes' : 'no');
    localStorage.setItem(consentKey, choice === 'no' ? 'no' : 'yes');
  } catch {
    return 'no';
  }
  return choice;
}

// Only public storefront pages are candidates, even when navigating with RSC.
export function isStorefront(path: string) {
  return /^(?:\/|\/(?:news|privasi|promo\/hobo-geometris|layanan\/(?:grosir-tas|tas-custom-oem|pabrik-tas-yogyakarta)|(?:news|products)\/[A-Za-z0-9_-]{1,120})\/?)$/.test(
    path,
  );
}

const anchors = new Set([
  'home',
  'main',
  'koleksi',
  'kemitraan',
  'pabrik',
  'oem',
  'cara-pengadaan',
  'promo',
  'komunitas',
  'berita',
  'kontak',
  'faq',
  'tentang',
  'koleksi-baru',
  'warna',
  'detail-tas',
  'promo-main',
  'catalog-models',
  'showroom-collection',
]);
const adKeys = new Set([
  'gclid',
  'gbraid',
  'wbraid',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
]);

function recordableUrl(url: URL, maskedAdUrls: boolean) {
  if (
    url.username ||
    url.password ||
    (url.hash && !anchors.has(url.hash.slice(1)))
  )
    return false;
  if (!url.search) return true;
  // Require literal parameter names: encoded aliases might evade project-level
  // URL masking. Do not rewrite the landing URL or interfere with GTM.
  return (
    maskedAdUrls &&
    url.search
      .slice(1)
      .split('&')
      .every((pair) => {
        const [key, value, extra] = pair.split('=');
        return (
          adKeys.has(key) &&
          extra === undefined &&
          !!value &&
          /^[a-z0-9._~-]{1,256}$/i.test(value)
        );
      })
  );
}

export function permittedPage(
  href: string,
  referrer: string,
  maskedAdUrls: boolean,
) {
  try {
    const page = new URL(href);
    if (!isStorefront(page.pathname) || !recordableUrl(page, maskedAdUrls))
      return false;
    if (!referrer) return true;
    const ref = new URL(referrer);
    if (!recordableUrl(ref, maskedAdUrls)) return false;
    return page.origin === ref.origin
      ? isStorefront(ref.pathname)
      : ref.pathname === '/';
  } catch {
    return false;
  }
}

let owned = false;
let tag: HTMLScriptElement | undefined;
let allowAdUrls = false;

function send(...args: Command) {
  try {
    window.clarity?.(...args);
  } catch {
    // A disabled or blocked analytics SDK must never block a purchase.
  }
}

function clearCookies() {
  // Revocation may happen on a page on which we never loaded the SDK.
  try {
    if (!/(?:^|;\s*)_cl(?:ck|sk)=/.test(document.cookie)) return;
    for (const name of ['_clck', '_clsk']) {
      const expired = name + '=; Max-Age=0; Path=/; SameSite=Lax';
      document.cookie = expired;
      if (/(^|\.)loongjump\.com$/.test(location.hostname))
        document.cookie = expired + '; Domain=loongjump.com';
    }
  } catch {
    // Private browsing may disable all cookie access.
  }
}

export function syncClarity(
  projectId: string,
  allowed: boolean,
  maskedAdUrls: boolean,
) {
  const consent = !!projectId && allowed && readConsent(true) === 'both';
  if (
    !consent ||
    !permittedPage(location.href, document.referrer, maskedAdUrls)
  ) {
    if (tag) {
      // If the async script is still in flight, discard queued grants/events.
      if (window.clarity?.q) window.clarity.q.length = 0;
      if (!consent)
        send('consentv2', {
          ad_Storage: 'denied',
          analytics_Storage: 'denied',
        });
      // Denied mode alone still permits cookieless collection.
      send('stop');
      tag.remove();
      tag = undefined;
    }
    if (projectId && !consent) clearCookies();
    return;
  }
  if (tag || (!owned && window.clarity)) return;
  const script = document.createElement('script');
  const shim: Clarity = (...args: Command) => {
    (shim.q ??= []).push(args);
  };
  window.clarity = shim;
  owned = true;
  tag = script;
  allowAdUrls = maskedAdUrls;
  send('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  script.async = true;
  script.referrerPolicy = 'no-referrer';
  script.src = 'https://www.clarity.ms/tag/' + projectId;
  script.onerror = () => {
    if (script !== tag) return;
    script.remove();
    tag = undefined;
    if (window.clarity === shim) delete window.clarity;
  };
  document.head.appendChild(script);
}

export function trackInquiry(stage: Stage, topic: 'OEM & Custom' | 'Grosir') {
  if (
    !tag ||
    readConsent(true) !== 'both' ||
    !permittedPage(location.href, document.referrer, allowAdUrls) ||
    !['open', 'submit', 'success', 'error'].includes(stage) ||
    (topic !== 'OEM & Custom' && topic !== 'Grosir')
  )
    return;
  send(
    'event',
    'inquiry_' + (topic === 'Grosir' ? 'wholesale' : 'oem') + '_' + stage,
  );
}
