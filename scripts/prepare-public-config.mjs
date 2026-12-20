// The Actions runner prepares the server-side Compose file after the image
// build. Only public values are permitted here. An explicit .env wins, even
// when empty, so operators can turn off an integration without a new image.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validMaskDate } from '../server/measurement.mjs';

export function publicCompose(source, env) {
  for (const [name, pattern, fallback] of [
    ['GOOGLE_SITE_VERIFICATION', /^[\w-]{12,256}$/, ''],
    ['MICROSOFT_CLARITY_PROJECT_ID', /^[a-z0-9]{4,48}$/i, ''],
    ['MICROSOFT_CLARITY_MASKED_AD_URLS', /^[01]$/, '0'],
  ]) {
    const value = env[name]?.trim();
    if (!value) continue;
    if (
      !pattern.test(value) &&
      !(name === 'MICROSOFT_CLARITY_MASKED_AD_URLS' && validMaskDate(value))
    ) {
      throw new Error('Invalid public setting ' + name);
    }
    const marker = '${' + name + ':-' + fallback + '}';
    if (!source.includes(marker))
      throw new Error('Missing placeholder ' + name);
    source = source.replace(marker, '${' + name + '-' + value + '}');
  }
  return source;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const source = readFileSync('compose.yaml', 'utf8');
  writeFileSync('compose.yaml', publicCompose(source, process.env));
}
