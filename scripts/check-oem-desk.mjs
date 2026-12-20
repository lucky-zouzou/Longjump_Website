import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/storage.mjs';
import { accountSchema } from '../server/accounts.mjs';
import { handleOperations } from '../server/operations.mjs';

// Isolated in-memory database. The upload decoder is exercised separately at intake.
const db = openDatabase(':memory:').sqlite;
accountSchema(db);
const fixture = Buffer.from([255, 216, 255, 1, 255, 217]);
const topic = 'OEM & Custom';
const filter = new URLSearchParams({ topic }).toString();

for (const role of ['owner', 'manager', 'sales', 'editor', 'analyst', 'other'])
  db.prepare('INSERT INTO ops_members(user_id,role) VALUES (?,?)').run(
    role,
    role === 'other' ? 'sales' : role,
  );
function inquiry(id, assignee, kind = topic) {
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO inquiries(id,request_key,payload_hash,topic,payload,created_at,updated_at,assignee) VALUES(?,?,?,?,?,?,?,?)',
  ).run(
    id,
    randomUUID(),
    'test',
    kind,
    JSON.stringify({
      name: id,
      note: 'Brief <sample>',
      oemImageCount: kind === topic ? 2 : undefined,
      quantity: '80',
      timeline: 'September',
    }),
    now,
    now,
    assignee,
  );
  if (kind === topic) {
    for (const position of [1, 0]) {
      db.prepare(
        'INSERT INTO oem_reference_images(id,inquiry_id,filename,mime,size,position,data) VALUES(?,?,?,?,?,?,?)',
      ).run(
        id + '-' + position,
        id,
        id + '-<' + position + '>.jpg',
        'image/jpeg',
        fixture.length,
        position,
        fixture,
      );
    }
  }
}
function get(path, id = 'sales') {
  return handleOperations(
    new Request(new URL(path, 'http://localhost/api/ops/')),
    { db, user: id ? { id } : null },
  );
}
try {
  inquiry('assigned', 'sales');
  inquiry('other-buyer', 'other');
  inquiry('wholesale', 'sales', 'Grosir');
  const notes = 'notes?id=assigned';
  const image = 'oem-reference?id=assigned-0';
  const report = 'leads/report?id=assigned';
  await test('OEM list, filtered export and counts match the assigned scope', async () => {
    const list = await (await get('leads?' + filter)).json();
    assert.equal(list.total, 1);
    assert.equal(list.leads[0].details.oemImageCount, 2);
    assert.equal(list.leads[0].id, 'assigned');
    assert.doesNotMatch(JSON.stringify(list), /\.jpg|data:image/);
    const all = await (await get('leads?' + filter, 'owner')).json();
    assert.equal(all.total, 2);
    for (const path of ['leads', 'leads/report'])
      assert.equal((await get(path + '?topic=invalid')).status, 400);
    const html = await (await get('leads/report?' + filter)).text();
    assert.match(html, /OEM 定制/);
    assert.doesNotMatch(html, /other-buyer|wholesale/);
    const wholesale = await (await get('leads/report?topic=Grosir')).text();
    assert.match(wholesale, /wholesale/);
    assert.doesNotMatch(wholesale, /OEM 参考图|data:image/);
  });
  await test('Customer references are available before any follow-up, ordered, private and separate from notes', async () => {
    const history = await (await get(notes)).json();
    assert.deepEqual(history.notes, []);
    assert.equal(history.total, 0);
    assert.deepEqual(
      history.oemImages.map((i) => i.position),
      [0, 1],
    );
    assert.equal(history.oemImages[0].url, '/api/ops/' + image);
    assert.equal(history.oemImages[0].data, undefined);
    const r = await get(image);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    assert.equal(r.headers.get('cache-control'), 'private, no-store');
    assert.equal(r.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), fixture);
    assert.equal((await get('note-image?id=assigned-0')).status, 404);
  });
  await test('Metadata, image and single-report access all follow live assignment and role changes', async () => {
    for (const path of [notes, image, report]) {
      for (const who of [null, 'editor', 'analyst'])
        assert.equal((await get(path, who)).status, 403);
      assert.equal((await get(path, 'other')).status, 404);
      for (const who of ['manager', 'owner'])
        assert.equal((await get(path, who)).status, 200);
    }
    const assign = db.prepare(
      "UPDATE inquiries SET assignee=? WHERE id='assigned'",
    );
    assign.run('other');
    for (const path of [notes, image, report]) {
      assert.equal((await get(path)).status, 404);
      assert.equal((await get(path, 'other')).status, 200);
    }
    assign.run('sales');
    db.exec("UPDATE ops_members SET active=0 WHERE user_id='sales'");
    for (const path of [notes, image, report])
      assert.equal((await get(path)).status, 403);
    db.exec("UPDATE ops_members SET active=1 WHERE user_id='sales'");
  });
  await test('Both report languages include buyer references before the sales feedback, escape names and count both', async () => {
    db.prepare('INSERT INTO ops_notes VALUES (?,?,?,?,?,?)').run(
      'followup',
      'assigned',
      'sales',
      'internal',
      'Reply sample',
      new Date().toISOString(),
    );
    db.prepare('INSERT INTO ops_note_images VALUES (?,?,?,?,?,?,?)').run(
      'response',
      'followup',
      'reply.jpg',
      'image/jpeg',
      fixture.length,
      0,
      fixture,
    );
    const zh = await (await get(report)).text();
    assert.match(zh, /客户提供的 OEM 参考图 \(2\)/);
    assert.match(zh, /图片 3/);
    assert.match(zh, /Brief &lt;sample&gt;/);
    assert.match(
      zh,
      /assigned-&lt;0&gt;\.jpg.*assigned-&lt;1&gt;\.jpg.*Reply sample.*reply\.jpg/s,
    );
    assert.doesNotMatch(zh, /assigned-<0>|other-buyer/);
    const html = await (await get(report + '&lang=id')).text();
    assert.match(html, /Gambar referensi OEM dari pelanggan \(2\)/);
    assert.match(html, /Gambar 3/);
    assert.equal(
      (html.match(/src="data:image\/jpeg;base64,/g) || []).length,
      3,
    );
    assert.match(html, /September/);
  });
  await test('Reference images count towards the existing report size limit before encoding', async () => {
    // Simulate near-limit attachment metadata without allocating a 48 MiB export.
    const insert = db.prepare(
      'INSERT INTO ops_note_images VALUES (?,?,?,?,?,?,?)',
    );
    for (let pos = 1; pos <= 24; pos++) {
      insert.run(
        'reply-' + pos,
        'followup',
        'sample.jpg',
        'image/jpeg',
        2 * 1024 * 1024 - (pos === 1 ? fixture.length : 0),
        pos,
        fixture,
      );
    }
    assert.equal((await get(report)).status, 413);
  });
} finally {
  db.close();
}
