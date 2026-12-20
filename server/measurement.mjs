// A project may need time to propagate newly saved query masks.
export function validMaskDate(value) {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value.replace('Z', '.000Z')
  );
}

// Called by the server layout at request time. Only public identifiers cross
// the server/client boundary, never an env object or API access token.
export function publicMeasurement(
  env = globalThis.process?.env ?? {},
  now = Date.now(),
) {
  const google = (env.GOOGLE_SITE_VERIFICATION || '')
    .trim()
    .replace(/^google-site-verification=/, '');
  const project = (env.MICROSOFT_CLARITY_PROJECT_ID || '').trim();
  const masks = env.MICROSOFT_CLARITY_MASKED_AD_URLS;
  return {
    verification: /^[A-Za-z0-9_-]{12,256}$/.test(google) ? google : '',
    projectId: /^[a-z0-9]{4,48}$/i.test(project) ? project : '',
    // Only enable after every approved query key has been masked in Clarity.
    maskedAdUrls:
      masks === '1' || (validMaskDate(masks) && now >= Date.parse(masks)),
  };
}
