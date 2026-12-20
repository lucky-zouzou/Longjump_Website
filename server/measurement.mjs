// Called by the server layout at request time. Only public identifiers cross
// the server/client boundary, never an env object or API access token.
export function publicMeasurement(env = globalThis.process?.env ?? {}) {
  const google = (env.GOOGLE_SITE_VERIFICATION || '')
    .trim()
    .replace(/^google-site-verification=/, '');
  const project = (env.MICROSOFT_CLARITY_PROJECT_ID || '').trim();
  return {
    verification: /^[A-Za-z0-9_-]{12,256}$/.test(google) ? google : '',
    projectId: /^[a-z0-9]{4,48}$/i.test(project) ? project : '',
    // Only enable after every approved query key has been masked in Clarity.
    maskedAdUrls: env.MICROSOFT_CLARITY_MASKED_AD_URLS === '1',
  };
}
