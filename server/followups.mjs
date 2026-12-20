import { randomUUID, createHash } from 'node:crypto';
import { renderLeadReport, reportHeaders } from './lead-report.mjs';

const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
const json = (data) =>
  Response.json(data, {
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
  });
const text = (value, max, required = false) => {
  if (
    typeof value !== 'string' ||
    value.length > max ||
    (required && !value.trim())
  )
    fail(400, '请检查必填内容和长度');
  return value.trim();
};
const managers = (user) => ['owner', 'manager'].includes(user.role);

// Shared by the list and report. Never let an export broaden a salesperson's scope.
export function leadFilter(user, params) {
  if (!managers(user) && user.role !== 'sales')
    fail(403, '当前角色不能查看询盘');
  const where = [],
    args = [],
    scope = params.get('scope'),
    topic = params.get('topic'),
    status = params.get('status');
  if (!managers(user) || scope === 'mine') {
    where.push('assignee=?');
    args.push(user.id);
  }
  if (scope === 'pool' && managers(user)) where.push('assignee IS NULL');
  if (topic) {
    if (!['Grosir', 'OEM & Custom'].includes(topic)) fail(400, '选项无效');
    where.push('topic=?');
    args.push(topic);
  }
  if (status) {
    if (!['new', 'contacted', 'quoted', 'closed'].includes(status))
      fail(400, '选项无效');
    where.push('status=?');
    args.push(status);
  }
  const q = text(params.get('q') || '', 100);
  if (q) {
    where.push('(id LIKE ? OR payload LIKE ?)');
    args.push(`%${q}%`, `%${q}%`);
  }
  return { clause: where.length ? ` WHERE ${where.join(' AND ')}` : '', args };
}

function imageType(buffer) {
  if (buffer.length < 24) return null;
  if (
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    buffer.toString('ascii', 12, 16) === 'IHDR' &&
    buffer.subarray(-8, -4).toString() === 'IEND'
  )
    return 'image/png';
  if (
    buffer[0] === 255 &&
    buffer[1] === 216 &&
    buffer[2] === 255 &&
    buffer.at(-2) === 255 &&
    buffer.at(-1) === 217
  )
    return 'image/jpeg';
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP' &&
    buffer.readUInt32LE(4) + 8 === buffer.length &&
    ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.toString('ascii', 12, 16))
  )
    return 'image/webp';
  return null;
}

function imagesFrom(input = []) {
  if (!Array.isArray(input) || input.length > 6)
    fail(400, '每次跟进最多上传 6 张图片');
  let total = 0;
  return input.map((item) => {
    if (
      !item ||
      typeof item.base64 !== 'string' ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
        item.base64,
      )
    )
      fail(400, '图片内容无效，请重新选择');
    const data = Buffer.from(item.base64, 'base64');
    if (!data.length || data.length > 2 * 1024 * 1024)
      fail(413, '单张图片最大 2 MB，请压缩后重试');
    total += data.length;
    if (total > 8 * 1024 * 1024) fail(413, '每次跟进图片合计不能超过 8 MB');
    const mime = imageType(data);
    if (!mime) fail(400, '仅支持 JPG、PNG 或 WebP 图片');
    return {
      filename: text(item.name, 180, true),
      data,
      mime,
      size: data.length,
    };
  });
}

// Only return attachment metadata after the current lead assignment was checked.
function imageList(db, parentId, oem = false) {
  const endpoint = oem ? 'oem-reference' : 'note-image';
  return db
    .prepare(
      oem
        ? 'SELECT id,filename,mime,size,position FROM oem_reference_images WHERE inquiry_id=? ORDER BY position'
        : 'SELECT id,filename,mime,size,position FROM ops_note_images WHERE note_id=? ORDER BY position',
    )
    .all(parentId)
    .map((image) => ({
      ...image,
      url: `/api/ops/${endpoint}?id=${encodeURIComponent(image.id)}`,
    }));
}

function embeddedImage(image) {
  return {
    name: image.filename,
    src: `data:${image.mime};base64,${Buffer.from(image.data).toString('base64')}`,
  };
}

export function handleFollowups({
  db,
  user,
  url,
  method,
  data,
  canLead,
  transaction,
  audit,
}) {
  const oem = url.pathname === '/api/ops/oem-reference';
  if (oem || url.pathname === '/api/ops/note-image') {
    if (method !== 'GET') fail(405, 'Method not allowed');
    const image = db
      .prepare(
        oem
          ? 'SELECT id,inquiry_id FROM oem_reference_images WHERE id=?'
          : 'SELECT i.id,n.inquiry_id FROM ops_note_images i JOIN ops_notes n ON n.id=i.note_id WHERE i.id=?',
      )
      .get(text(url.searchParams.get('id'), 80, true));
    if (!image) fail(404, '图片不存在');
    canLead(db, user, image.inquiry_id);
    const stored = db
      .prepare(
        oem
          ? 'SELECT mime,data FROM oem_reference_images WHERE id=?'
          : 'SELECT mime,data FROM ops_note_images WHERE id=?',
      )
      .get(image.id);
    return new Response(stored.data, {
      headers: {
        'Content-Type': stored.mime,
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
        'Content-Disposition': 'inline',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }
  if (url.pathname === '/api/ops/notes') {
    const id = text(
      method === 'GET' ? url.searchParams.get('id') : data.id,
      80,
      true,
    );
    canLead(db, user, id);
    if (method === 'GET') {
      const offset = Number(url.searchParams.get('offset') || 0);
      if (!Number.isSafeInteger(offset) || offset < 0) fail(400, '页码无效');
      const notes = db
        .prepare(
          'SELECT n.*,a.name FROM ops_notes n LEFT JOIN local_accounts a ON a.user_id=n.actor WHERE inquiry_id=? ORDER BY created_at DESC,n.id DESC LIMIT 20 OFFSET ?',
        )
        .all(id, offset);
      const total = db
        .prepare('SELECT COUNT(*) total FROM ops_notes WHERE inquiry_id=?')
        .get(id).total;
      return json({
        oemImages: offset === 0 ? imageList(db, id, true) : undefined,
        notes: notes.map((n) => ({ ...n, images: imageList(db, n.id) })),
        total,
        hasMore: offset + notes.length < total,
      });
    }
    if (method !== 'POST') fail(405, 'Method not allowed');
    const message = text(data.message || '', 4000),
      channel = data.channel,
      images = imagesFrom(data.images);
    if (!message && !images.length) fail(400, '请填写跟进内容或选择图片');
    if (!['internal', 'email', 'whatsapp', 'phone'].includes(channel))
      fail(400, '选项无效');
    const key = text(data.requestKey || randomUUID(), 80, true);
    const hash = createHash('sha256')
      .update(
        JSON.stringify({
          id,
          message,
          channel,
          images: images.map((i) => ({
            name: i.filename,
            hash: createHash('sha256').update(i.data).digest('hex'),
          })),
        }),
      )
      .digest('hex');
    const previous = db
      .prepare(
        'SELECT * FROM ops_note_requests WHERE actor=? AND request_key=?',
      )
      .get(user.id, key);
    if (previous) {
      if (previous.payload_hash !== hash)
        fail(409, '本次保存内容已变更，请重新打开跟进表单');
      return json({ saved: true, id: previous.note_id });
    }
    const noteId = randomUUID();
    transaction(db, () => {
      db.prepare(
        'INSERT INTO ops_notes(id,inquiry_id,actor,channel,message,created_at) VALUES (?,?,?,?,?,?)',
      ).run(noteId, id, user.id, channel, message, new Date().toISOString());
      for (const [position, image] of images.entries())
        db.prepare('INSERT INTO ops_note_images VALUES (?,?,?,?,?,?,?)').run(
          randomUUID(),
          noteId,
          image.filename,
          image.mime,
          image.size,
          position,
          image.data,
        );
      db.prepare('INSERT INTO ops_note_requests VALUES (?,?,?,?)').run(
        user.id,
        key,
        hash,
        noteId,
      );
      audit(db, user, 'inquiry.followup', id);
    });
    return json({ saved: true, id: noteId });
  }
  if (url.pathname === '/api/ops/leads/report' && method === 'GET') {
    const { clause, args } = leadFilter(user, url.searchParams);
    const id = url.searchParams.get('id');
    const leads = id
      ? [canLead(db, user, text(id, 80, true))]
      : db
          .prepare(
            `SELECT * FROM inquiries${clause} ORDER BY created_at DESC,id DESC LIMIT 201`,
          )
          .all(...args);
    if (leads.length > 200)
      fail(413, '一次最多导出 200 条询盘，请先筛选后重试');
    // Check the total before reading blobs; never silently omit records or images.
    const imageBytes = db.prepare(
      `SELECT
         (SELECT COALESCE(SUM(size),0) FROM ops_note_images
          WHERE note_id IN (SELECT id FROM ops_notes WHERE inquiry_id=?)) +
         (SELECT COALESCE(SUM(size),0) FROM oem_reference_images
          WHERE inquiry_id=?) AS bytes`,
    );
    let totalBytes = 0;
    for (const lead of leads) {
      totalBytes += imageBytes.get(lead.id, lead.id).bytes;
      if (totalBytes > 48 * 1024 * 1024)
        fail(413, '报告图片较多，请缩小筛选范围或单独导出客户');
    }
    const referenceImages = db.prepare(
      'SELECT filename,mime,data FROM oem_reference_images WHERE inquiry_id=? ORDER BY position',
    );
    const report = leads.map((l) => ({
      ...l,
      details: JSON.parse(l.payload),
      oemImages: referenceImages.all(l.id).map(embeddedImage),
      owner:
        db
          .prepare('SELECT name FROM local_accounts WHERE user_id=?')
          .get(l.assignee)?.name || l.assignee,
      notes: db
        .prepare(
          'SELECT n.*,a.name FROM ops_notes n LEFT JOIN local_accounts a ON a.user_id=n.actor WHERE inquiry_id=? ORDER BY created_at,n.id',
        )
        .all(l.id)
        .map((n) => ({
          ...n,
          images: db
            .prepare(
              'SELECT filename,mime,data FROM ops_note_images WHERE note_id=? ORDER BY position',
            )
            .all(n.id)
            .map(embeddedImage),
        })),
    }));
    const language = url.searchParams.get('lang') === 'id' ? 'id' : 'zh-CN';
    audit(db, user, 'inquiry.export', id || `filtered:${leads.length}`);
    return new Response(
      renderLeadReport(report, {
        language,
        author: user.name || user.id,
        filters: id ? null : Object.fromEntries(url.searchParams),
      }),
      { headers: reportHeaders },
    );
  }
  return null;
}
