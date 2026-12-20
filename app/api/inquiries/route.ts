import { env } from 'cloudflare:workers';
import { formatOemBrief } from '@/lib/oem-brief';
import { verifyTurnstile } from '@/server/turnstile.mjs';
import { getDb } from '@/db';
import { validateLead } from '@/lib/lead-validation';
import { getLiveProducts } from '@/lib/server-catalog';
import { isSameOrigin, json, readSmallJson } from '@/lib/server-http';

export async function POST(request: Request) {
  if (!isSameOrigin(request))
    return json({ error: 'Kirim permintaan melalui situs ini.' }, 403);
  let validated: ReturnType<typeof validateLead>;
  let products: Awaited<ReturnType<typeof getLiveProducts>>;
  let raw: Record<string, unknown>;
  try {
    products = await getLiveProducts();
  } catch {
    return json(
      { error: 'Katalog belum dapat dimuat. Coba lagi sebentar.' },
      503,
    );
  }
  try {
    raw = (await readSmallJson(
      request,
      request.headers.get('x-lj-references') === '1' ? 850 * 1024 : 18500,
    )) as Record<string, unknown>;
    const row = await getDb()
      .prepare('SELECT value FROM ops_settings WHERE id=1')
      .first<{ value: string }>();
    validated = validateLead(
      raw,
      products,
      row ? JSON.parse(row.value).extraFields : [],
    );
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error ? error.message : 'Periksa formulir Anda.',
      },
      400,
    );
  }
  const { requestKey, details } = validated;
  const block = await verifyTurnstile(
    raw.turnstileToken,
    'inquiry',
    request.url,
  );
  if (block) return json({ error: block.error }, block.status);

  const images: Uint8Array[] = [];
  const fingerprints: string[] = [];
  if (raw.oemImages !== undefined) {
    const input = raw.oemImages;
    if (
      details.topic !== 'OEM & Custom' ||
      !Array.isArray(input) ||
      !input.length ||
      input.length > 3
    )
      return json(
        { error: 'Lampirkan maksimal 3 gambar untuk permintaan OEM.' },
        400,
      );
    if (!env.normalizeOemJpeg)
      return json(
        { error: 'Pemrosesan gambar belum tersedia. Coba lagi nanti.' },
        503,
      );
    try {
      for (const item of input) {
        if (
          typeof item?.base64 !== 'string' ||
          !item.base64.length ||
          item.base64.length > 245760
        )
          throw Error('Invalid size');
        images.push(await env.normalizeOemJpeg(item.base64));
        // Stable across codec updates, independent of the verification token.
        const hash = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(item.base64),
        );
        fingerprints.push(
          Array.from(new Uint8Array(hash), (b) =>
            b.toString(16).padStart(2, '0'),
          ).join(''),
        );
      }
    } catch {
      return json(
        {
          error:
            'Gambar tidak dapat dibaca. Pilih ulang foto JPG, PNG, atau WebP.',
        },
        400,
      );
    }
  }
  const note = [
    details.note,
    formatOemBrief(details.oem),
    images.length &&
      `Gambar referensi: ${images.length} (lihat di dasbor situs LOONG JUMP).`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const payload = JSON.stringify({
    ...details,
    note,
    ...(images.length ? { oemImageCount: images.length } : {}),
    items: details.items.map((item) => ({
      ...item,
      name: products.find((p) => p.id === item.productId)!.name,
    })),
  });
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(
      JSON.stringify(images.length ? { details, fingerprints } : details),
    ),
  );
  const payloadHash = Array.from(new Uint8Array(digest), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');
  try {
    const db = getDb();
    const id = `LJ-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()}`;
    const now = new Date().toISOString();
    let sessionId: string | null = null;
    if (
      typeof raw.analyticsSession === 'string' &&
      /^[a-f0-9-]{36}$/i.test(raw.analyticsSession)
    ) {
      const hash = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(raw.analyticsSession),
      );
      sessionId = Array.from(new Uint8Array(hash), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('');
    }
    const visit = sessionId
      ? await db
          .prepare(
            'SELECT source FROM ops_visits WHERE session_id=? AND created_at>=? ORDER BY created_at LIMIT 1',
          )
          .bind(sessionId, new Date(Date.now() - 1800000).toISOString())
          .first<{ source: string }>()
      : null;
    const ua = request.headers.get('user-agent') || '';
    const device = /ipad|tablet/i.test(ua)
      ? 'tablet'
      : /mobile|android/i.test(ua)
        ? 'mobile'
        : 'desktop';
    // Unique request key makes retries safe, including a connection lost after commit.
    const insert = db
      .prepare(
        'INSERT INTO inquiries (id, request_key, payload_hash, topic, payload, created_at, updated_at,source,country,device,session_id) VALUES (?, ?, ?, ?, ?, ?, ?,?,?,?,?) ON CONFLICT(request_key) DO NOTHING',
      )
      .bind(
        id,
        requestKey,
        payloadHash,
        details.topic,
        payload,
        now,
        now,
        visit?.source || 'website',
        details.country || 'unknown',
        device,
        visit ? sessionId : null,
      );
    if (images.length) {
      // On a retry the generated ID does not exist. Never attach images to
      // an existing lead, including when the original request is concurrent.
      await db.batch([
        insert,
        ...images.map((image, index) =>
          db
            .prepare(
              "INSERT INTO oem_reference_images (id, inquiry_id, filename, mime, size, position, data) SELECT ?, id, ?, 'image/jpeg', ?, ?, ? FROM inquiries WHERE id=? AND request_key=?",
            )
            .bind(
              crypto.randomUUID(),
              `referensi-${index + 1}.jpg`,
              image.byteLength,
              index,
              image,
              id,
              requestKey,
            ),
        ),
      ]);
    } else {
      await insert.run();
    }
    const saved = await db
      .prepare('SELECT id, payload_hash FROM inquiries WHERE request_key = ?')
      .bind(requestKey)
      .first<{ id: string; payload_hash: string }>();
    if (!saved) throw new Error('No receipt');
    if (saved.payload_hash !== payloadHash)
      return json(
        {
          error:
            'Formulir berubah. Muat ulang halaman sebelum membuat permintaan baru.',
        },
        409,
      );
    return json({ reference: saved.id }, 201);
  } catch {
    // Never log buyer data or claim successful delivery when storage fails.
    return json(
      {
        error:
          'Belum mendapat konfirmasi penyimpanan. Coba kirim lagi; isian Anda tetap tersedia. Anda juga dapat menghubungi kami lewat WhatsApp.',
      },
      503,
    );
  }
}
