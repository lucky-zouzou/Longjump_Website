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
// Neither a previously saved Clarity opt-in nor the form's contact permission
// authorises new Google measurement events.
const googleActionsKey = 'lj.analytics.google.actions.v1';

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

export function saveConsent(
  choice: Choice,
  withClarity: boolean,
  googleActions = false,
): Choice {
  try {
    // Revoke first so a failed save cannot accidentally grant new permissions.
    localStorage.setItem(googleActionsKey, 'no');
    if (withClarity || choice === 'no' || localStorage.getItem(clarityKey))
      localStorage.setItem(clarityKey, choice === 'both' ? 'yes' : 'no');
    localStorage.setItem(consentKey, choice === 'no' ? 'no' : 'yes');
    if (googleActions && choice !== 'no')
      localStorage.setItem(googleActionsKey, 'yes');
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

// Keep the existing first-touch source for other visitors. Only distinguish
// the two owned campaign labels; never copy arbitrary terms or click IDs.
export function visitCampaign(search: string) {
  const params = new URLSearchParams(search);
  const source = params.get('utm_source') || '';
  if (source === 'google' && params.get('utm_medium') === 'cpc') {
    const name = params.get('utm_campaign');
    if (name === 'lj_grosir_exact') return 'google.grosir_exact';
    if (name === 'lj_oem_exact') return 'google.oem_exact';
  }
  return /^[a-z][a-z0-9._-]{0,79}$/i.test(source) ? source : '';
}

function recordableUrl(url: URL, maskedAdUrls: boolean, google = false) {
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
          (adKeys.has(key) ||
            (google &&
              (key === 'gad_source' || key === 'gad_campaignid') &&
              /^\d{1,24}$/.test(value))) &&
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
  google = false,
) {
  try {
    const page = new URL(href);
    if (
      !isStorefront(page.pathname) ||
      !recordableUrl(page, maskedAdUrls, google)
    )
      return false;
    if (!referrer) return true;
    const ref = new URL(referrer);
    if (!recordableUrl(ref, maskedAdUrls, google)) return false;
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

// Google events are independent of the Clarity SDK. Only publish a fixed
// event vocabulary on public pages, never a form field, receipt or link URL.
function googleActionsAllowed() {
  return (
    readConsent(false) === 'internal' &&
    localStorage.getItem(googleActionsKey) === 'yes' &&
    permittedPage(location.href, document.referrer, true, true)
  );
}

type GoogleAction =
  | {
      event: 'lj_inquiry_saved';
      transaction_id: string;
      inquiry_type: 'wholesale' | 'oem';
    }
  | {
      event: 'lj_whatsapp_click' | 'lj_distributor_click';
      transaction_id: null;
      inquiry_type: null;
    };

function pushAction(action: GoogleAction) {
  const host = window as Window & { dataLayer?: GoogleAction[] };
  // GTM's head bootstrap owns this queue. Do not install a second tag.
  if (!host.dataLayer || !googleActionsAllowed()) return false;
  host.dataLayer.push(action);
  return true;
}

// Google Ads imports this existing GA4 event by its exact name. The live
// container has a Google tag, but no trigger for lj_inquiry_saved. Use the
// same queue and destination, without loading another tag or page_view.
// If GTM takes over this mapping, remove this bridge in the same release.
function queueQuote(
  _command: 'event',
  _name: '获取报价Minta Penawaran',
  _fields: {
    send_to: 'G-53FBQR02YH';
    transaction_id: string;
    inquiry_type: 'wholesale' | 'oem';
  },
) {
  if (
    !['https://loongjump.com', 'https://www.loongjump.com'].includes(
      location.origin,
    ) ||
    !googleActionsAllowed()
  )
    return;
  // Google tag commands use an Arguments object, not an array.
  const host = window as Window & { dataLayer?: unknown[] };
  host.dataLayer?.push(arguments);
}

const recorded = new Set<string>();

export async function trackSavedInquiry(
  reference: string,
  topic: 'OEM & Custom' | 'Grosir',
) {
  try {
    if (
      typeof reference !== 'string' ||
      !/^LJ-\d{8}-[0-9A-F]{12}$/.test(reference) ||
      (topic !== 'Grosir' && topic !== 'OEM & Custom') ||
      !googleActionsAllowed()
    )
      return;
    // The API returns the same receipt after a lost response / idempotent
    // retry. Derive a stable, opaque conversion key from that receipt alone.
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode('lj_inquiry_saved:' + reference),
    );
    const id =
      'lj_' +
      Array.from(new Uint8Array(digest, 0, 16), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('');
    const key = 'lj.analytics.sent.' + id;
    if (recorded.has(id)) return;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      // In-memory deduplication still works if session storage is unavailable.
    }
    // Recheck permission in pushAction in case it changed during hashing.
    const inquiryType = topic === 'Grosir' ? 'wholesale' : 'oem';
    if (
      !pushAction({
        event: 'lj_inquiry_saved',
        transaction_id: id,
        inquiry_type: inquiryType,
      })
    )
      return;
    recorded.add(id);
    queueQuote('event', '获取报价Minta Penawaran', {
      send_to: 'G-53FBQR02YH',
      transaction_id: id,
      inquiry_type: inquiryType,
    });
    sessionStorage.setItem(key, '1');
  } catch {
    // Storage, Web Crypto and a third-party script must never affect a receipt.
  }
}

export function trackOutbound(
  link: Pick<HTMLAnchorElement, 'origin' | 'pathname'>,
  whatsappNumber: string | null,
) {
  try {
    const event =
      link.origin === 'https://wa.me' &&
      whatsappNumber &&
      link.pathname === '/' + whatsappNumber
        ? 'lj_whatsapp_click'
        : link.origin === 'https://admin.loongjump.com' &&
            /^\/distributor\/apply\/?$/.test(link.pathname)
          ? 'lj_distributor_click'
          : null;
    // Clear the preceding GTM variables on the next same-page click.
    if (event) pushAction({ event, transaction_id: null, inquiry_type: null });
  } catch {
    // Always allow the original link to work.
  }
}
