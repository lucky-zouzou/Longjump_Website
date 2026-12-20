'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ArrowLeft, Check, Truck } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { InquiryDialog } from '@/components/inquiry-dialog';
import type {
  PublicData,
  PublicSettings,
} from '@/components/operations-public';
import { getWhatsAppUrl } from '@/lib/site-content';

const variants = [
  ['hitam', 'Hitam', '#3a3330'],
  ['merah', 'Merah', '#823e46'],
  ['putih', 'Putih', '#eeeae1'],
  ['abu-abu', 'Abu-abu', '#898682'],
  ['merah-muda', 'Merah muda', '#ecaaa3'],
  ['kuning', 'Kuning', '#dfa534'],
  ['hijau', 'Hijau', '#3c6252'],
] as const;
const details = [
  [
    'ukuran',
    'Ukuran M & L',
    'Tawarkan M (30 × 20 × 8 cm) untuk pelanggan yang suka tas ringkas, atau L (38 × 26 × 12 cm) untuk ruang ekstra. Ukuran ditulis dalam urutan panjang × tinggi × lebar.',
  ],
  [
    'kapasitas',
    'Ruang dalam',
    'Kompartemen utama beritsleting dilengkapi satu saku dalam. Pouch senada membantu memisahkan barang kecil dari isi tas lainnya.',
  ],
  [
    'detail',
    'Detail tas',
    'Motif geometris berulang pada badan tas dan pouch. Lis dan jahitan di sepanjang tali bahu membingkai bentuk tas.',
  ],
  [
    'skala',
    'Perbandingan ukuran',
    'Gunakan ponsel 6,7 inci di foto sebagai pembanding saat menjelaskan ukuran tas kepada pelanggan.',
  ],
  [
    'tampak-samping',
    'Tampak samping',
    'Lihat lekuk bukaan, tali bahu, dan posisi pouch saat tas dilihat dari samping.',
  ],
  [
    'panduan',
    'Panduan warna',
    'Gunakan panduan ini untuk mencocokkan warna saat memesan ulang. Diagram di sebelah kanan menunjukkan ukuran L.',
  ],
] as const;
const regular = 283000,
  savingPercent = 62,
  price = (regular * (100 - savingPercent)) / 100;
const rp = (n: number) => 'Rp' + n.toLocaleString('id-ID');
function Shot({
  id,
  alt,
  hero = false,
  sizes = '(max-width: 760px) 94vw, 520px',
}: {
  id: string;
  alt: string;
  hero?: boolean;
  sizes?: string;
}) {
  const src = '/images/promo/hobo/' + id;
  return (
    // oxlint-disable-next-line next/no-img-element -- The campaign ships pre-encoded WebP variants in both display sizes.
    <img
      src={src + '-1040.webp'}
      srcSet={src + '-560.webp 560w, ' + src + '-1040.webp 1040w'}
      sizes={hero ? '(max-width: 760px) 96vw, 600px' : sizes}
      alt={alt}
      width="1040"
      height="1040"
      loading={hero ? 'eager' : 'lazy'}
      fetchPriority={hero ? 'high' : undefined}
      decoding="async"
    />
  );
}
export function HoboCampaign() {
  const [color, setColor] = useState<number | null>(null),
    [size, setSize] = useState<'M' | 'L' | null>(null);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState<PublicSettings>();
  const item = color !== null ? variants[color] : null;
  const context = [
    'Promo Tas Hobo Geometris · Seri GY202601',
    `Harga promo ${rp(price)}/tas (diskon ${savingPercent}% dari ${rp(regular)}). Ongkir belum termasuk.`,
    item ? 'Warna: ' + item[1] : '',
    size ? 'Ukuran: ' + size : '',
  ]
    .filter(Boolean)
    .join('\n');
  const wa = getWhatsAppUrl(
    'Halo tim LOONG JUMP, saya ingin cek stok dan ongkir untuk toko saya.\n' +
      context,
  )!;
  useEffect(() => {
    const ac = new AbortController();
    fetch('/api/public/content?view=settings', { signal: ac.signal })
      .then(async (r) => {
        if (r.ok) {
          const p = (await r.json()) as PublicData;
          if (!ac.signal.aborted) setSettings(p.settings);
        }
      })
      .catch(() => {});
    return () => ac.abort();
  }, []);
  const ask = () => setOpen(true);
  return (
    <div className="hcp">
      <header className="hcp-head">
        <Link prefetch={false} href="/" aria-label="LOONG JUMP beranda">
          <BrandLogo />
        </Link>
        <span>Grosir tas bahu</span>
        <a href="#warna">Pilihan warna</a>
        <a href="#detail-tas">Ukuran &amp; detail</a>
        <Link prefetch={false} href="/#koleksi">
          Katalog lengkap <ArrowUpRight size={16} />
        </Link>
        <button type="button" className="hcp-head-ask" onClick={ask}>
          Tanya tim grosir <ArrowUpRight size={16} />
        </button>
      </header>
      <main id="promo-main">
        <section className="hcp-hero" aria-labelledby="promo-title">
          <div className="hcp-intro">
            <p className="hcp-kicker">
              <i /> PROMO GROSIR · SERI GY202601
            </p>
            <h1 id="promo-title">
              Tas Hobo <em>Geometris.</em>
            </h1>
            <p className="hcp-deck">
              Satu harga grosir untuk tujuh warna dan ukuran M maupun L. Tiap
              tas bahu dilengkapi pouch senada.
            </p>
          </div>
          <figure className="hcp-cover">
            <div className="hcp-cover-photo">
              <Shot
                id={item?.[0] || 'palet'}
                alt={
                  item
                    ? 'Tas Hobo Geometris warna ' +
                      item[1] +
                      ' dengan pouch senada'
                    : 'Tujuh warna Tas Hobo Geometris LOONG JUMP dengan pouch senada'
                }
                hero
              />
            </div>
            <figcaption>
              <b aria-live="polite">{item ? item[1] : 'Semua warna'}</b>
              {item ? (
                <button type="button" onClick={() => setColor(null)}>
                  Lihat semua warna
                </button>
              ) : (
                <a href="#warna">Lihat 7 warna ↓</a>
              )}
              <a href="#detail-tas">Lihat detail ↓</a>
            </figcaption>
          </figure>
          <div className="hcp-buy">
            <div className="hcp-pricing">
              <div className="hcp-price-line">
                <strong>{rp(price)}</strong>
                <span>/ tas</span>
                <b>Diskon {savingPercent}%</b>
              </div>
              <p>
                <s>{rp(regular)}</s> Hemat {rp(regular - price)} per tas
              </p>
              <small>
                <Truck size={17} /> Belum termasuk ongkir ke kota Anda.
              </small>
            </div>
            <fieldset className="hcp-choice">
              <legend>
                Warna <span>{item ? item[1] : '7 pilihan'}</span>
              </legend>
              <div className="hcp-swatches">
                {variants.map(([id, label, hex], i) => (
                  <button
                    type="button"
                    key={id}
                    aria-label={'Warna ' + label}
                    aria-pressed={color === i}
                    title={label}
                    onClick={() => setColor(color === i ? null : i)}
                  >
                    <i
                      style={{
                        backgroundColor: hex,
                        color:
                          i === 2 || i === 4 || i === 5 ? '#25352a' : 'white',
                      }}
                    >
                      {color === i && <Check size={16} />}
                    </i>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="hcp-choice">
              <legend>
                Ukuran <span>Panjang × tinggi × lebar</span>
              </legend>
              <div className="hcp-sizes">
                {(['M', 'L'] as const).map((s, i) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSize(size === s ? null : s)}
                    aria-pressed={s === size}
                  >
                    <b>{s}</b>
                    {i ? '38 × 26 × 12' : '30 × 20 × 8'} cm
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="hcp-ctas">
              <button className="hcp-ask" type="button" onClick={ask}>
                Cek stok & ongkir <ArrowUpRight size={19} />
              </button>
              <a href={wa} target="_blank" rel="noreferrer">
                WhatsApp <ArrowUpRight size={16} />
              </a>
            </div>
            <p className="hcp-footnote">
              {item || size
                ? 'Pilihan Anda otomatis masuk ke formulir. Anda belum membuat pesanan.'
                : 'Belum menentukan warna atau ukuran? Anda bisa bertanya dulu tanpa memesan.'}
            </p>
          </div>
        </section>
        <section
          className="hcp-gallery"
          id="warna"
          aria-labelledby="warna-heading"
        >
          <h2 id="warna-heading">
            Warna untuk <em>etalase Anda.</em>
          </h2>
          <p className="hcp-deck">
            Padukan hitam, putih, atau abu-abu dengan kuning dan merah muda
            sebagai aksen. Untuk nuansa yang lebih gelap, coba merah dan hijau.
          </p>
          <div className="hcp-colors">
            {variants.map(([id, label, hex], index) => (
              <figure key={id}>
                <a
                  href={'/images/promo/hobo/' + id + '-1040.webp'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={'Perbesar foto warna ' + label}
                >
                  <Shot
                    id={id}
                    alt={'Tas Hobo Geometris dan pouch warna ' + label}
                    sizes="(max-width: 760px) 45vw, (max-width: 1050px) 29vw, 292px"
                  />
                </a>
                <figcaption>
                  <strong>
                    <i style={{ backgroundColor: hex }} aria-hidden="true" />
                    {label}
                  </strong>
                  <button
                    type="button"
                    aria-label={'Tanya stok warna ' + label}
                    onClick={() => {
                      setColor(index);
                      ask();
                    }}
                  >
                    Tanya stok <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                </figcaption>
              </figure>
            ))}
            <div className="hcp-restock">
              <h3>Isi ulang stok?</h3>
              <p>
                Dahulukan warna yang sering dicari. Jika perlu, tulis jumlah
                tiap warna dan ukuran di catatan.
              </p>
              <button type="button" onClick={ask}>
                Tanya tim grosir <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
        </section>
        <section
          className="hcp-story"
          id="detail-tas"
          aria-labelledby="detail-heading"
        >
          <h2 id="detail-heading">
            Ukuran &amp; <em>detail tas.</em>
          </h2>
          <div className="hcp-detail-grid">
            {details.map(([id, label, description]) => (
              <figure key={id}>
                <a
                  href={'/images/promo/hobo/' + id + '-1040.webp'}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={'Perbesar foto: ' + label}
                >
                  <Shot
                    id={id}
                    alt={label + ' — Tas Hobo Geometris'}
                    sizes="(max-width: 600px) 90vw, (max-width: 1050px) 44vw, 385px"
                  />
                </a>
                <figcaption>
                  <h3>{label}</h3>
                  <p>{description}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
        <footer className="hcp-footer">
          <div>
            <p className="hcp-kicker">LOONG JUMP · GROSIR</p>
            <h2>
              Berapa ongkir ke <em>toko Anda?</em>
            </h2>
            <p>
              Isi nama, nomor WhatsApp atau email, dan kota tujuan. Tim grosir
              akan mengecek stok dan ongkir sebelum Anda memesan.
            </p>
          </div>
          <button className="hcp-ask" type="button" onClick={ask}>
            Cek stok & ongkir <ArrowUpRight size={18} />
          </button>
        </footer>
      </main>
      <nav className="hcp-base">
        <Link prefetch={false} href="/">
          <ArrowLeft size={14} /> Beranda LOONG JUMP
        </Link>
        <Link prefetch={false} href="/privasi">
          Privasi
        </Link>
      </nav>
      {!open && (
        <aside className="hcp-sticky" aria-label="Hubungi tim grosir">
          <div>
            <b>{rp(price)} / tas</b>
            <small>Belum termasuk ongkir</small>
          </div>
          <button className="hcp-ask" type="button" onClick={ask}>
            Cek stok & ongkir <ArrowUpRight size={17} />
          </button>
        </aside>
      )}
      <InquiryDialog
        open={open}
        onOpenChange={setOpen}
        topic="Grosir"
        onTopicChange={() => {}}
        items={[]}
        onItemsChange={() => {}}
        promotionsOnly
        settings={settings}
        promotionContext={context}
      />
    </div>
  );
}
