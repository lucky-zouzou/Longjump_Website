// Production release checks. Never log vendor responses, keys or page contents.
import { turnstileConfig, verifyTurnstile } from '../server/turnstile.mjs';

const config = turnstileConfig();
if (config.mode !== 'active') throw Error('Turnstile must be active');

if (process.argv[2] === '--html') {
  let html = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) html += chunk;
  const tag = html
    .split('</head>')[0]
    .match(/<meta\b[^>]*name="lj-turnstile-sitekey"[^>]*content="([^"]+)"/);
  if (tag?.[1] !== config.site || html.includes(config.secret))
    throw Error('Unexpected Turnstile configuration in the public page');
  console.log('Turnstile active and public key verified.');
} else {
  // Invalid response is expected. A bad credential, HTTP or network failure
  // must stop the rollout instead of locking customers out of the form.
  let rejectedToken = false;
  const checkedFetch = async (...args) => {
    const response = await fetch(...args);
    if (response.ok) {
      const data = await response.clone().json();
      rejectedToken =
        data.success === false &&
        data['error-codes']?.includes('invalid-input-response');
    }
    return response;
  };
  const result = await verifyTurnstile(
    'invalid-release-check',
    'inquiry',
    'https://loongjump.com/',
    checkedFetch,
  );
  if (result?.status !== 403 || !rejectedToken)
    throw Error('Cloudflare Siteverify preflight failed');
  console.log(
    'Cloudflare Siteverify rejected the invalid test response as expected.',
  );
}
