'use client';

import Link from 'next/link';
import { useFormGuard } from './form-guard';
import { responsiveImage } from '@/lib/images';
import { useEffect, useState, type SubmitEvent } from 'react';
type Promotion = {
  id: string;
  title: string;
  cadence: string;
  price: number;
  regular_price: number | null;
  starts_at: string;
  ends_at: string;
  product_id: string;
  product_name: string;
  image: string;
};
type Feedback = {
  id: string;
  display_name: string;
  category: string;
  message: string;
  reply: string;
  created_at: string;
};
const categories: Record<string, string> = {
  produk: 'Produk & kualitas',
  layanan: 'Pelayanan',
  ide: 'Ide untuk koleksi berikutnya',
};
const money = (v: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(v);
export function DailyPromotion({
  onInquiry,
}: {
  onInquiry: (id: string | null, context: string) => void;
}) {
  const [promo, setPromo] = useState<Promotion | null>(null),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      fetch('/api/public/promotions', { cache: 'no-store' })
        .then(async (r) => {
          if (!r.ok) throw Error();
          return r.json() as Promise<{
            promotions: Promotion[];
            serverTime: string;
          }>;
        })
        .then((d) => {
          if (live) {
            setPromo(d.promotions[0] || null);
            setLoaded(true);
            setError(false);
          }
        })
        .catch(() => {
          if (live) {
            setPromo(null);
            setLoaded(true);
            setError(true);
          }
        });
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, []);
  // An expired offer disappears even if a later refresh fails.
  useEffect(() => {
    if (!promo) return;
    const delay = Math.min(
      Math.max(0, Date.parse(promo.ends_at) - Date.now()),
      2147483647,
    );
    const timer = setTimeout(() => setPromo(null), delay);
    return () => clearTimeout(timer);
  }, [promo]);
  return (
    <section
      className="daily-promo section-wrap"
      id="promo"
      aria-labelledby="promo-heading"
    >
      <div>
        <p className="eyebrow">PILIHAN SPESIAL DARI PABRIK</p>
        <h2 id="promo-heading">
          {!promo
            ? 'Harga untuk toko Anda.'
            : promo.cadence === 'weekly'
              ? 'Promo minggu ini.'
              : 'Promo hari ini.'}
        </h2>
        <p>
          {promo
            ? 'Cek harga per tas dan masa berlaku sebelum menambah stok.'
            : 'Harga grosir mulai 1 pcs untuk koleksi LOONG JUMP, termasuk saat tidak ada promo.'}
        </p>
      </div>
      {promo ? (
        <article className="promo-product">
          {promo.image && (
            // The CMS can reference media outside the build-time image manifest.
            // oxlint-disable-next-line next/no-img-element
            <img
              {...responsiveImage(
                promo.image,
                '(max-width: 767px) 90vw, 480px',
              )}
              alt={promo.product_name}
              loading="lazy"
            />
          )}
          <div>
            <span className="promo-badge">
              {promo.cadence === 'weekly'
                ? 'PILIHAN MINGGU INI'
                : 'PILIHAN HARI INI'}
            </span>
            <h3>{promo.title}</h3>
            <a href={`/products/${encodeURIComponent(promo.product_id)}`}>
              {promo.product_name} ↗
            </a>
            <p className="promo-price">
              {money(promo.price)}{' '}
              {promo.regular_price && <del>{money(promo.regular_price)}</del>}
              <small> / pcs</small>
            </p>
            <p>
              Berlaku sampai{' '}
              {new Intl.DateTimeFormat('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'Asia/Jakarta',
              }).format(new Date(promo.ends_at))}{' '}
              WIB.
            </p>
            <p>
              Stok dan ongkos kirim dikonfirmasi oleh tim sebelum pemesanan.
            </p>
            <button
              className="button button-primary"
              onClick={() =>
                onInquiry(
                  promo.product_id,
                  `Referensi promo ${promo.id}: ${promo.product_name} — ${money(promo.price)}/pcs, berakhir ${promo.ends_at}. Harga dan stok dikonfirmasi tim.`,
                )
              }
            >
              Cek stok & ongkir promo ↗
            </button>
          </div>
        </article>
      ) : (
        <div className="engagement-empty" aria-live="polite">
          <h3>
            {!loaded
              ? 'Memuat pilihan spesial…'
              : error
                ? 'Promo belum dapat dimuat.'
                : 'Belum ada promo aktif.'}
          </h3>
          <p>
            {error
              ? 'Silakan coba lagi nanti atau hubungi tim kami.'
              : 'Beri tahu kami model dan kota tujuan untuk mengecek harga, warna, dan ongkir.'}
          </p>
          <button
            className="text-link"
            aria-haspopup="dialog"
            onClick={() => onInquiry(null, '')}
          >
            Minta harga grosir ↗
          </button>
        </div>
      )}
    </section>
  );
}
export function FactoryCommunity({ onInquiry }: { onInquiry: () => void }) {
  const [engaged, setEngaged] = useState(false);
  const guard = useFormGuard('community', engaged);
  const [rows, setRows] = useState<Feedback[]>([]),
    [more, setMore] = useState(false),
    [offset, setOffset] = useState(0),
    [loadError, setLoadError] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState(''),
    [error, setError] = useState('');
  function load(start: number, signal?: AbortSignal) {
    return fetch(`/api/public/community?offset=${start}`, {
      cache: 'no-store',
      signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const page = (await response.json()) as {
          feedback: Feedback[];
          hasMore: boolean;
        };
        if (signal?.aborted) return;
        setRows((prev) =>
          start ? [...prev, ...page.feedback] : page.feedback,
        );
        setOffset(start + page.feedback.length);
        setMore(page.hasMore);
      })
      .catch(() => {
        if (!signal?.aborted)
          setLoadError('Masukan belum dapat dimuat. Silakan coba lagi.');
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }
  function loadMore() {
    setLoading(true);
    setLoadError('');
    void load(rows.length ? offset : 0);
  }
  useEffect(() => {
    const controller = new AbortController();
    void load(0, controller.signal);
    return () => controller.abort();
  }, []);
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setEngaged(true);
    if (busy || !guard.ready) return;
    const form = event.currentTarget;
    const d = new FormData(form);
    setBusy(true);
    setError('');
    setResult('');
    try {
      const r = await fetch('/api/public/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          turnstileToken: guard.token,
          displayName: d.get('displayName'),
          contact: d.get('contact'),
          category: d.get('category'),
          message: d.get('message'),
          website: d.get('website'),
          consent: d.get('consent') === 'on',
          publicConsent: d.get('publicConsent') === 'on',
        }),
      });
      const data = (await r.json()) as { id: string };
      if (!r.ok)
        throw Error(
          r.status === 429
            ? 'Terlalu banyak kiriman. Silakan coba lagi nanti.'
            : r.status >= 500
              ? 'Layanan sedang sibuk. Silakan coba lagi.'
              : 'Periksa formulir Anda, lalu coba lagi.',
        );
      setResult(
        `Terima kasih! Nomor masukan Anda: ${data.id}. Tim akan meninjaunya. Masukan hanya ditampilkan jika Anda mengizinkan dan sudah ditinjau.`,
      );
      form.reset();
      setEngaged(false);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Tidak dapat mengirim. Silakan coba lagi.',
      );
    } finally {
      guard.renew();
      setBusy(false);
    }
  }
  return (
    <section
      className="factory-community section-wrap"
      data-clarity-mask="true"
      id="komunitas"
      aria-labelledby="community-heading"
    >
      <div className="community-intro">
        <p className="eyebrow">KOMUNITAS PABRIK · LOONG JUMP</p>
        <h2 id="community-heading">
          Ide dari
          <br />
          toko Anda.
        </h2>
        <p>
          Tali bahu lebih lebar, kantong tambahan, atau warna baru? Bagikan
          usulan untuk koleksi berikutnya. Jangan tulis nomor kontak di kolom
          publik.
        </p>
        <p>
          Kiriman ditinjau sebelum ditampilkan dan bukan ulasan pembelian
          terverifikasi.
        </p>
        <button
          className="text-link"
          onClick={onInquiry}
          aria-haspopup="dialog"
        >
          Tanya harga secara pribadi ↗
        </button>
      </div>
      <div className="community-grid">
        <form onSubmit={submit} className="feedback-form">
          <h3>Sampaikan masukan Anda</h3>
          <label>
            Nama tampilan / nama samaran
            <input
              onFocus={() => setEngaged(true)}
              onChange={() => setEngaged(true)}
              name="displayName"
              maxLength={60}
              required
              autoComplete="off"
            />
          </label>
          <label>
            Topik
            <select name="category">
              {Object.entries(categories).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Masukan Anda
            <textarea
              onFocus={() => setEngaged(true)}
              name="message"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              placeholder="Ceritakan pengalaman atau saran Anda…"
            />
          </label>
          <label>
            Email / WhatsApp (opsional, tidak ditampilkan)
            <input name="contact" maxLength={200} />
          </label>
          <p>
            Jangan menulis nomor telepon, alamat, nomor pesanan, atau data
            pribadi di bagian masukan.
          </p>
          <div className="feedback-trap" aria-hidden="true">
            <label>
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <label className="feedback-check">
            <input type="checkbox" name="consent" required />
            <span>
              Saya setuju masukan dan kontak saya diproses untuk tindak lanjut
              sesuai{' '}
              <Link
                href="/privasi"
                prefetch={false}
                target="_blank"
                rel="noreferrer"
              >
                kebijakan privasi
              </Link>
              .
            </span>
          </label>
          <label className="feedback-check">
            <input type="checkbox" name="publicConsent" />
            <span>
              Boleh tampilkan nama tampilan dan masukan saya, beserta balasan
              tim, setelah ditinjau. Jika tidak dicentang, kiriman hanya untuk
              tim pabrik.
            </span>
          </label>
          {guard.field}
          <button
            className="button button-primary"
            disabled={busy || (engaged && !guard.ready)}
          >
            {busy ? 'Mengirim…' : 'Kirim masukan ↗'}
          </button>
          {error && <p role="alert">{error}</p>}
          {result && <p aria-live="polite">{result}</p>}
        </form>
        <div className="community-feed">
          <h3>Dari komunitas</h3>
          {loadError ? (
            <div aria-live="polite">
              <p>{loadError}</p>
              <button onClick={loadMore} disabled={loading}>
                Coba lagi
              </button>
            </div>
          ) : !rows.length ? (
            <p aria-live="polite">
              {loading
                ? 'Memuat masukan…'
                : 'Belum ada masukan yang dipublikasikan. Jadilah yang pertama berbagi.'}
            </p>
          ) : null}
          {rows.map((row) => (
            <article key={row.id}>
              <span>{categories[row.category]}</span>
              <h4>{row.display_name}</h4>
              <time dateTime={row.created_at}>
                {new Intl.DateTimeFormat('id-ID', {
                  dateStyle: 'medium',
                  timeZone: 'Asia/Jakarta',
                }).format(new Date(row.created_at))}
              </time>
              <p>{row.message}</p>
              {row.reply && (
                <div className="factory-reply">
                  <strong>Balasan tim LOONG JUMP</strong>
                  <p>{row.reply}</p>
                </div>
              )}
            </article>
          ))}
          {more && (
            <button className="text-link" disabled={loading} onClick={loadMore}>
              {loading ? 'Memuat…' : 'Lihat masukan lainnya ↓'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
