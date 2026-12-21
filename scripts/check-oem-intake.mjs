// After building the Node target, launch an isolated test instance. No real
// Turnstile, visitor, CRM or notification endpoint is contacted.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
import { syncEnvelope } from '../server/admin-inquiry-sync.mjs';
import { turnstileConfig, verifyTurnstile } from '../server/turnstile.mjs';
import { handleOperations } from '../server/operations.mjs';

const dir = await mkdtemp(join(tmpdir(), 'lj-intake-'));
const port = String(process.env.QA_INTAKE_PORT || 34986);
assert.match(port, /^\d{4,5}$/);
const origin = 'http://127.0.0.1:' + port;
const password = join(dir, 'key');
await writeFile(password, randomUUID(), { mode: 0o600 });
const fixture = join(dir, 'fixture.mjs');
await writeFile(
  fixture,
  `
globalThis.fetch = async (url,options) => {
  if(String(url)!=='https://challenges.cloudflare.com/turnstile/v0/siteverify' ||
    options.method!=='POST' || options.body.get('secret')!==process.env.TURNSTILE_SECRET_KEY ||
    [...options.body.keys()].sort().join()!=='response,secret') throw Error('External request blocked');
  const t=options.body.get('response');
  if (t==='offline') throw Error('Timeout');
  return Response.json({success:t!=='bad', hostname:t==='wronghost'?'invalid.example':'127.0.0.1',
    action:t==='community'?'community':'inquiry'});
};
`,
);
const config = {
  TURNSTILE_SITE_KEY: 'local-test-site-123',
  TURNSTILE_SECRET_KEY: 'local-test-secret-' + randomUUID(),
};
assert.equal(turnstileConfig({}).mode, 'off');
assert.equal(
  turnstileConfig({ ...config, TURNSTILE_SECRET_KEY: '' }).mode,
  'invalid',
);
assert.equal(
  turnstileConfig({ ...config, TURNSTILE_SITE_KEY: '1x00000000000000000000AA' })
    .mode,
  'invalid',
);
assert.equal(
  (
    await verifyTurnstile(
      't',
      'inquiry',
      origin,
      async () => Response.json({ success: true }),
      config,
    )
  ).status,
  403,
);
assert.equal(
  (
    await verifyTurnstile(
      't',
      'inquiry',
      origin,
      async () =>
        Response.json({
          success: false,
          'error-codes': ['timeout-or-duplicate'],
        }),
      config,
    )
  ).status,
  403,
);
const child = spawn(
  process.execPath,
  ['--import', fixture, 'server/index.mjs'],
  {
    env: {
      PATH: process.env.PATH,
      HOME: dir,
      HOST: '127.0.0.1',
      PORT: port,
      LOONGJUMP_ORIGIN: origin,
      LOONGJUMP_ALLOW_HTTP: '1',
      NODE_ENV: 'production',
      LOONGJUMP_DATA_DIR: dir,
      LOONGJUMP_ADMIN_PASSWORD_FILE: password,
      LOONGJUMP_ADMIN_EMAIL: 'preview@example.test',
      SALES_ADMIN_EMAILS: 'preview@example.test',
      ...config,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  },
);
const exit = once(child, 'exit');
let db;
try {
  await Promise.race([
    once(child.stdout, 'data', { signal: AbortSignal.timeout(12000) }).then(
      ([data]) => assert.match(String(data), /LOONG JUMP ready/),
    ),
    exit.then(() => {
      throw Error('Preview not running');
    }),
  ]);
  db = new DatabaseSync(join(dir, 'inquiries.sqlite'));
  const page = await (await fetch(origin)).text();
  assert.ok(page.includes(config.TURNSTILE_SITE_KEY));
  assert.ok(!page.includes(config.TURNSTILE_SECRET_KEY));
  const post = (body, path = '/api/inquiries') =>
    fetch(origin + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        'x-lj-references': '1',
      },
      body: JSON.stringify(body),
    });
  const oemImages = [];
  for (const background of ['#20554b', '#90342b', '#ffffee']) {
    const jpeg = await sharp({
      create: { width: 300, height: 200, channels: 3, background },
    })
      .jpeg()
      .withMetadata()
      .toBuffer();
    oemImages.push({
      name: 'sensitive-name.jpg',
      base64: jpeg.toString('base64'),
    });
  }
  const input = {
    requestKey: randomUUID(),
    topic: 'OEM & Custom',
    contactType: 'Email',
    contact: 'buyer@example.test',
    name: 'Test buyer',
    city: 'Bandung',
    country: 'Indonesia',
    buyerType: 'Brand OEM',
    company: '',
    items: [],
    quantity: '120',
    timeline: 'September',
    note: 'Tas dengan logo butik',
    consent: true,
    oem: {
      bagType: 'Tote bag',
      projectStage: 'Desain sendiri',
      budgetIdr: '150.000',
      sample: 'Ingin sampel',
    },
    oemImages,
    turnstileToken: 'inquiry',
  };
  for (const [token, code] of [
    [undefined, 403],
    ['wronghost', 403],
    ['community', 403],
    ['a'.repeat(2049), 403],
    ['bad', 403],
    ['offline', 503],
  ]) {
    assert.equal(
      (await post({ ...input, turnstileToken: token })).status,
      code,
    );
  }
  for (const change of [
    { oemImages: [{ base64: 'broken' }] },
    { oemImages: [...oemImages, oemImages[0]] },
    { topic: 'Grosir', oem: undefined },
    { consent: false },
    { buyerType: 'Unknown value' },
    { oemImages: [{ base64: 'a'.repeat(245764) }] },
  ]) {
    assert.equal((await post({ ...input, ...change })).status, 400);
  }
  // Prove no partial lead, outbox message or image survives a storage error.
  db.exec(
    "CREATE TRIGGER fixture_failure BEFORE INSERT ON oem_reference_images WHEN NEW.position=1 BEGIN SELECT RAISE(ABORT,'fixture'); END",
  );
  assert.equal((await post(input)).status, 503);
  db.exec('DROP TRIGGER fixture_failure');
  const count = (table) =>
    db.prepare('SELECT count(*) AS n FROM ' + table).get().n;
  assert.deepEqual(
    ['inquiries', 'oem_reference_images', 'admin_inquiry_outbox'].map(count),
    [0, 0, 0],
  );
  const refs = await Promise.all(
    ['one', 'two'].map(async (turnstileToken) => {
      const r = await post({ ...input, turnstileToken });
      assert.equal(r.status, 201);
      return (await r.json()).reference;
    }),
  );
  assert.ok(refs[0] && refs[0] === refs[1]);
  assert.equal(
    (await post({ ...input, oemImages: oemImages.slice(1) })).status,
    409,
  );
  assert.deepEqual(
    ['inquiries', 'oem_reference_images', 'admin_inquiry_outbox'].map(count),
    [1, 3, 1],
  );
  const row = db
    .prepare(
      'SELECT i.*,o.generation FROM inquiries i JOIN admin_inquiry_outbox o ON o.inquiry_id=i.id',
    )
    .get();
  assert.doesNotMatch(row.payload, /base64|turnstileToken|sensitive-name/i);
  assert.equal(JSON.parse(row.payload).oem.budgetIdr, '150000');
  assert.equal(JSON.parse(row.payload).buyerType, 'Brand OEM');
  const sent = syncEnvelope(row, 'local').details;
  assert.equal(sent.buyerType, 'Brand OEM');
  assert.match(sent.note, /Rp150.000/);
  assert.match(sent.note, /Gambar referensi: 3/);
  assert.equal(sent.quantity, '120');
  assert.equal(sent.timeline, 'September');
  const user = { id: 'website-admin' };
  const view = (path) =>
    handleOperations(new Request(origin + '/api/ops/' + path), { db, user });
  const notes = await (await view('notes?id=' + row.id)).json();
  assert.equal(notes.oemImages.length, 3);
  for (const image of notes.oemImages) {
    assert.equal((await fetch(origin + image.url)).status, 401);
    const res = await handleOperations(new Request(origin + image.url), {
      db,
      user,
    });
    assert.equal(res.status, 200);
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    assert.equal(meta.width, 300);
    assert.equal(meta.exif, undefined);
  }
  const report = await (await view('leads/report?id=' + row.id)).text();
  assert.equal((report.match(/data:image\/jpeg;base64,/g) || []).length, 3);
  assert.match(report, /Desain sendiri/);
  assert.match(report, /Brand OEM/);
  const feedback = {
    consent: true,
    publicConsent: false,
    displayName: 'Local',
    category: 'ide',
    message: 'Tambah foto produk.',
  };
  for (const [turnstileToken, status] of [
    ['inquiry', 403],
    ['community', 201],
  ])
    assert.equal(
      (await post({ ...feedback, turnstileToken }, '/api/public/community'))
        .status,
      status,
    );
  console.log(
    'PASS runtime keys, mock Siteverify, scope and failure handling, private JPEG normalization, rollback, identical retries, admin report and sync summary.',
  );
} finally {
  db?.close();
  child.kill('SIGTERM');
  await exit;
  await rm(dir, { recursive: true, force: true });
}
