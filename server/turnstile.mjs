// Runtime-only configuration. Never serialize this object to the browser.
export function turnstileConfig(environment = globalThis.process?.env ?? {}) {
  const site = environment.TURNSTILE_SITE_KEY?.trim() || '';
  const secret = environment.TURNSTILE_SECRET_KEY?.trim() || '';
  if (!site && !secret) return { mode: 'off' };
  // Do not activate partial credentials or Cloudflare's always-pass test keys.
  if (
    !/^[\w-]{12,100}$/.test(site) ||
    !/^[\w-]{20,200}$/.test(secret) ||
    site === secret ||
    /^[123]x0{15}/.test(site) ||
    /^[123]x0{20}/.test(secret)
  )
    return { mode: 'invalid' };
  return { mode: 'active', site, secret };
}

export function publicTurnstileKey() {
  return turnstileConfig().site || '';
}

const unavailable = {
  status: 503,
  error:
    'Verifikasi belum tersedia. Coba lagi atau hubungi kami melalui WhatsApp.',
};
const rejected = {
  status: 403,
  error:
    'Verifikasi belum berhasil atau sudah kedaluwarsa. Silakan verifikasi lagi.',
};

// The action is fixed by each route, never derived from a field in the POST.
// Verify before persisting any inquiry or feedback. The receipt key remains
// independent of the single-use token and may survive network failures.
export async function verifyTurnstile(
  token,
  action,
  url,
  fetcher = fetch,
  environment = globalThis.process?.env ?? {},
) {
  const config = turnstileConfig(environment);
  if (config.mode === 'off') return null;
  if (config.mode !== 'active') return unavailable;
  if (typeof token !== 'string' || !token.trim() || token.length > 2048)
    return rejected;
  try {
    const hostname = new URL(environment.LOONGJUMP_ORIGIN || url).hostname;
    const response = await fetcher(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        body: new URLSearchParams({ secret: config.secret, response: token }),
        signal: AbortSignal.timeout(6500),
      },
    );
    if (!response.ok) return unavailable;
    const result = await response.json();
    if (result.success !== true) {
      const codes = result['error-codes'];
      if (
        Array.isArray(codes) &&
        codes.some((c) =>
          [
            'missing-input-secret',
            'invalid-input-secret',
            'internal-error',
          ].includes(c),
        )
      )
        return unavailable;
      return rejected;
    }
    if (result.hostname !== hostname || result.action !== action)
      return rejected;
    return null;
  } catch {
    return unavailable;
  }
}
