import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { openDatabase, migrate } from '../server/storage.mjs';
import { setAccount } from '../server/accounts.mjs';
import {
  initializeOperations,
  handleOperations,
} from '../server/operations.mjs';
import { createBackup } from '../server/backup.mjs';

const root = mkdtempSync(join(tmpdir(), 'lj-followup-test-'));
const db = openDatabase(join(root, 'test.sqlite')).sqlite;
const owner = { id: 'owner', name: 'Local owner', email: 'owner@example.test' };
const s1 = { id: 's1' },
  s2 = { id: 's2' },
  analyst = { id: 'analyst' };
process.env.SALES_ADMIN_EMAILS = owner.email;
setAccount(db, { ...owner, password: 'Local-tests-only-12345' });
initializeOperations(db);
for (const user of [s1, s2, analyst])
  db.prepare('INSERT INTO ops_members(user_id,role,active) VALUES (?,?,1)').run(
    user.id,
    user === analyst ? 'analyst' : 'sales',
  );
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZAAAAABJRU5ErkJggg==';
const image = { name: 'sample <design>.png', base64: png };
function lead(id, assignee = 's1', status = 'new', extra = {}) {
  db.prepare(
    'INSERT INTO inquiries(id,request_key,payload_hash,topic,payload,created_at,updated_at,assignee,status) VALUES (?,?,?,?,?,?,?,?,?)',
  ).run(
    id,
    randomUUID(),
    'qa',
    'OEM & Custom',
    JSON.stringify({
      name: 'Test <buyer>',
      contactType: 'Email',
      contact: 'buyer@example.test',
      company: id,
      city: 'Jakarta',
      note: 'Initial <script>alert(1)</script>',
      items: [{ productId: 'P1', name: 'Sample bag', quantity: '12' }],
      ...extra,
    }),
    new Date().toISOString(),
    new Date().toISOString(),
    assignee,
    status,
  );
  return id;
}
async function call(path, method = 'GET', body, user = owner, headers = {}) {
  return handleOperations(
    new Request('http://localhost:3000/api/ops/' + path, {
      method,
      headers: {
        origin: 'http://localhost:3000',
        'content-type': 'application/json',
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
    { db, user, mediaDir: join(root, 'media') },
  );
}
const id = lead('test-a'),
  other = lead('test-b', 's2', 'quoted');
let imageId, noteId;
try {
  await test('migration keeps old notes and can be applied again', () => {
    db.prepare('INSERT INTO ops_notes VALUES (?,?,?,?,?,?)').run(
      'legacy',
      id,
      'owner',
      'internal',
      'Legacy note',
      '2026-01-01T00:00:00.000Z',
    );
    migrate(db);
    assert.equal(
      db.prepare('SELECT message FROM ops_notes WHERE id=?').get('legacy')
        .message,
      'Legacy note',
    );
  });
  await test('text + images are saved together, and unchanged retries are idempotent', async () => {
    const data = {
      id,
      channel: 'whatsapp',
      message: 'Sample revision <img src=x onerror=alert(1)>',
      images: [image, { ...image, name: 'second.png' }],
      requestKey: randomUUID(),
    };
    const first = await call('notes', 'POST', data, s1);
    assert.equal(first.status, 200);
    noteId = (await first.json()).id;
    const retry = await call('notes', 'POST', data, s1);
    assert.equal((await retry.json()).id, noteId);
    assert.equal(
      db
        .prepare('SELECT COUNT(*) n FROM ops_note_images WHERE note_id=?')
        .get(noteId).n,
      2,
    );
    assert.equal(
      db
        .prepare('SELECT COUNT(*) n FROM ops_activity WHERE action=?')
        .get('inquiry.followup').n,
      1,
    );
    assert.equal(
      (await call('notes', 'POST', { ...data, message: 'changed' }, s1)).status,
      409,
    );
    const history = await (await call('notes?id=' + id)).json();
    assert.equal(history.notes.length, 2);
    assert.equal(history.notes.find((n) => n.id === 'legacy').images.length, 0);
    imageId = history.notes.find((n) => n.id === noteId).images[0].id;
  });
  await test('each image is private and follows current lead assignment and account permissions', async () => {
    const path = 'note-image?id=' + imageId;
    for (const [user, status] of [
      [null, 403],
      [s2, 404],
      [analyst, 403],
    ])
      assert.equal((await call(path, 'GET', null, user)).status, status);
    const r = await call(path, 'GET', null, s1);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'private, no-store');
    assert.equal(r.headers.get('content-type'), 'image/png');
    assert.deepEqual(
      Buffer.from(await r.arrayBuffer()),
      Buffer.from(png, 'base64'),
    );
    db.prepare('UPDATE inquiries SET assignee=? WHERE id=?').run('s2', id);
    assert.equal((await call(path, 'GET', null, s1)).status, 404);
    db.prepare('UPDATE inquiries SET assignee=? WHERE id=?').run('s1', id);
    db.prepare('UPDATE ops_members SET active=0 WHERE user_id=?').run('s1');
    assert.equal((await call(path, 'GET', null, s1)).status, 403);
    db.prepare('UPDATE ops_members SET active=1 WHERE user_id=?').run('s1');
  });
  await test('image-only notes work; empty, forged, oversized or excessive images leave no partial note', async () => {
    assert.equal(
      (
        await call(
          'notes',
          'POST',
          { id, channel: 'internal', message: '', images: [image] },
          s1,
        )
      ).status,
      200,
    );
    const before = db.prepare('SELECT COUNT(*) n FROM ops_notes').get().n;
    for (const [images, status] of [
      [[], 400],
      [Array(7).fill(image), 400],
      [
        [
          {
            name: 'x.svg',
            base64: Buffer.from('<svg onload="alert(1)"></svg>').toString(
              'base64',
            ),
          },
        ],
        400,
      ],
      [[{ name: 'bad.png', base64: 'invalid!?' }], 400],
      [
        [
          {
            name: 'huge.png',
            base64: Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64'),
          },
        ],
        413,
      ],
    ]) {
      assert.equal(
        (
          await call(
            'notes',
            'POST',
            { id, channel: 'internal', message: '', images },
            s1,
          )
        ).status,
        status,
      );
    }
    assert.equal(
      db.prepare('SELECT COUNT(*) n FROM ops_notes').get().n,
      before,
    );
    assert.equal(
      (
        await call(
          'notes',
          'POST',
          {
            id: other,
            channel: 'internal',
            message: 'Forbidden',
            images: [image],
          },
          s1,
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await call(
          'notes',
          'POST',
          { id, channel: 'internal', message: 'Forbidden', images: [image] },
          s1,
          { origin: 'https://evil.test' },
        )
      ).status,
      403,
    );
  });
  await test('database failure rolls back both the note and all attachments', async () => {
    const before = db.prepare('SELECT COUNT(*) n FROM ops_notes').get().n;
    db.exec(
      "CREATE TRIGGER reject_image BEFORE INSERT ON ops_note_images BEGIN SELECT RAISE(ABORT,'simulated storage failure'); END",
    );
    assert.equal(
      (
        await call(
          'notes',
          'POST',
          { id, channel: 'internal', message: 'rollback', images: [image] },
          s1,
        )
      ).status,
      503,
    );
    db.exec('DROP TRIGGER reject_image');
    assert.equal(
      db.prepare('SELECT COUNT(*) n FROM ops_notes').get().n,
      before,
    );
  });
  await test('history can load all records beyond the old 100-note cutoff', async () => {
    for (let i = 0; i < 105; i++)
      db.prepare('INSERT INTO ops_notes VALUES (?,?,?,?,?,?)').run(
        'history-' + i,
        id,
        's1',
        'internal',
        'History item ' + i,
        '2026-02-01T00:00:00.000Z',
      );
    let offset = 0,
      seen = new Set(),
      more = true;
    while (more) {
      const data = await (
        await call(`notes?id=${id}&offset=${offset}`, 'GET', null, s1)
      ).json();
      for (const n of data.notes) seen.add(n.id);
      offset += data.notes.length;
      more = data.hasMore;
      assert.equal(data.total, 108);
    }
    assert.equal(seen.size, 108);
  });
  await test('print report embeds all images, complete history and escaped customer content in both languages', async () => {
    const zh = await call('leads/report?id=' + id);
    assert.equal(zh.status, 200);
    assert.match(
      zh.headers.get('content-security-policy'),
      /script-src 'sha256-/,
    );
    const html = await zh.text();
    assert.match(html, /客户跟进复盘报告/);
    assert.match(html, /History item 104/);
    assert.match(html, /Legacy note/);
    assert.match(html, /Sample bag/);
    assert.equal((html.match(/src="data:image\/png;base64,/g) || []).length, 3);
    assert.ok(html.includes(png));
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.match(html, /&lt;script&gt;alert/);
    assert.match(html, /打印 \/ 存为 PDF/);
    const indonesian = await (
      await call('leads/report?id=' + id + '&lang=id')
    ).text();
    assert.match(indonesian, /Laporan tinjauan tindak lanjut pelanggan/);
    assert.match(indonesian, /Cetak \/ Simpan PDF/);
    assert.match(indonesian, /History item 104/);
  });
  await test('bulk report uses the same filters as the list and never exposes other sales leads', async () => {
    assert.equal(
      (await call('leads/report?id=' + other, 'GET', null, s1)).status,
      404,
    );
    assert.equal(
      (await call('leads/report', 'GET', null, analyst)).status,
      403,
    );
    assert.equal((await call('leads/report', 'GET', null, null)).status, 403);
    const mine = await (await call('leads/report', 'GET', null, s1)).text();
    assert.ok(!mine.includes(other));
    assert.ok(mine.includes(id));
    for (const filter of [
      'status=quoted',
      'q=test-b',
      'scope=pool',
      'scope=mine',
    ]) {
      const list = await (await call('leads?' + filter)).json(),
        report = await (await call('leads/report?' + filter)).text();
      assert.equal(
        (report.match(/<article class="lead">/g) || []).length,
        list.total,
      );
    }
  });
  await test('bulk export includes records beyond one list page; large requests fail instead of truncating', async () => {
    for (let i = 0; i < 55; i++) lead('batch-' + i);
    const result = await (await call('leads/report?q=batch-')).text();
    assert.equal((result.match(/<article class="lead">/g) || []).length, 55);
    for (let i = 55; i < 201; i++) lead('batch-' + i);
    assert.equal((await call('leads/report?q=batch-')).status, 413);
    const filtered = await (await call('leads/report?q=test-a')).text();
    assert.match(filtered, /Legacy note/);
  });
  await test('normal backup and restore preserve attachment bytes and note relationships', () => {
    const path = createBackup(db, join(root, 'backups'), join(root, 'media'));
    const restored = openDatabase(path, { migrations: false }).sqlite;
    try {
      assert.deepEqual(
        Buffer.from(
          restored
            .prepare('SELECT data FROM ops_note_images WHERE id=?')
            .get(imageId).data,
        ),
        Buffer.from(png, 'base64'),
      );
      assert.equal(
        restored
          .prepare('SELECT note_id FROM ops_note_images WHERE id=?')
          .get(imageId).note_id,
        noteId,
      );
    } finally {
      restored.close();
    }
  });
} finally {
  db.close();
  rmSync(root, { recursive: true, force: true });
}
