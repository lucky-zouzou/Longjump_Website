import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const deploy = read('../server/deploy.sh');
const compose = read('../compose.yaml');
const flow = read('../.github/workflows/deploy.yml');
const site = 'qa-site-' + randomUUID();
const secret = 'qa-secret-' + randomUUID();
const input = site + '\n' + secret + '\n';
const credentials =
  'TURNSTILE_SITE_KEY=' + site + '\nTURNSTILE_SECRET_KEY=' + secret + '\n';

test('Deploy-only secret and no published logs', () => {
  assert.ok(
    flow.indexOf('secrets.TURNSTILE_SECRET_KEY') > flow.indexOf('docker save'),
  );
  assert.doesNotMatch(flow, /deploy\.log|ci-diag|contents: write/);
  assert.match(compose, /- \.\/secrets\/turnstile\.env/);
  assert.doesNotMatch(compose, /TURNSTILE_SECRET_KEY:/);
  assert.match(read('../.dockerignore'), /^secrets$/m);
});

// Exercise the release switch on a synthetic filesystem. All external calls
// are replaced. No actual Docker daemon, customer data or provider is used.
const fixture = `
docker(){
  case "$1 $2" in
    "run --rm") [[ "$SCENARIO" != preflight ]] ;;
    "inspect --format") [[ "$3" == *Health* ]] && echo healthy || echo previous ;;
    "compose up") [[ "$SCENARIO" != startup ]] ;;
    "exec -i") cat >/dev/null; [[ "$SCENARIO" != html ]] ;;
    *) return 0 ;;
  esac
}
curl(){ echo '{"content":[],"settings":{"test":true}}'; }
`;
for (const scenario of [
  'first',
  'update',
  'preflight',
  'startup',
  'html',
  'missing',
  'partial',
  'manual',
]) {
  test('Turnstile release ' + scenario, () => {
    const dir = mkdtempSync(join(tmpdir(), 'lj-guard-'));
    try {
      const at = (name) => join(dir, name);
      for (const name of ['app', 'app.new', 'secrets']) mkdirSync(at(name));
      writeFileSync(at('app.new/compose.yaml'), compose);
      writeFileSync(at('compose.yaml'), 'original');
      writeFileSync(at('app/original'), 'old');
      const target = at('secrets/turnstile.env');
      const previous = !['first', 'startup', 'missing'].includes(scenario);
      if (previous) writeFileSync(target, 'previous\n', { mode: 0o600 });
      const isolated = deploy.replace('cd /opt/loongjump-website', fixture);
      assert.ok(!isolated.includes('/opt/loongjump-website'));
      const result = spawnSync('bash', ['-c', isolated], {
        cwd: dir,
        encoding: 'utf8',
        env: {
          PATH: process.env.PATH,
          SCENARIO: scenario,
          LOONGJUMP_TURNSTILE_STDIN: scenario === 'manual' ? '0' : '1',
        },
        input:
          scenario === 'missing'
            ? ''
            : scenario === 'partial'
              ? site + '\n\n'
              : input,
        timeout: 8000,
      });
      assert.ok(
        !result.error && !(result.stdout + result.stderr).includes(secret),
      );
      const ok = ['first', 'update', 'manual'].includes(scenario);
      assert.equal(result.status, ok ? 0 : 1);
      assert.equal(existsSync(at('app/original')), !ok);
      assert.equal(
        readFileSync(at('compose.yaml'), 'utf8'),
        ok ? compose : 'original',
      );
      assert.deepEqual(
        readdirSync(at('secrets')),
        ok || previous ? ['turnstile.env'] : [],
      );
      if (ok || previous) {
        assert.equal(statSync(target).mode & 0o777, 0o600);
        assert.ok(
          readFileSync(target, 'utf8') ===
            (ok && scenario !== 'manual' ? credentials : 'previous\n'),
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('Release verification requires the matching public key and refuses a secret in HTML', () => {
  const page =
    '<head><meta name="lj-turnstile-sitekey" content="' + site + '"/></head>';
  for (const html of [
    page,
    page + secret,
    page.replace(site, 'another-site'),
    '<head></head>',
  ]) {
    const result = spawnSync(
      process.execPath,
      ['scripts/verify-turnstile.mjs', '--html'],
      {
        encoding: 'utf8',
        input: html,
        env: { TURNSTILE_SITE_KEY: site, TURNSTILE_SECRET_KEY: secret },
      },
    );
    assert.ok(!(result.stdout + result.stderr).includes(secret));
    assert.equal(result.status, html === page ? 0 : 1);
  }
});
