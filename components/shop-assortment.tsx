'use client';
/* oxlint-disable next/no-img-element */
import { useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { responsiveImage } from '@/lib/images';
import { products as originals, type Product } from '@/lib/site-content';

const edits = [
  {
    title: 'Untuk kerja',
    caption:
      'Padukan tote untuk hari sibuk, tas jinjing untuk rapat, dan tas selempang untuk perjalanan pulang.',
    ids: ['ds-17-black-l', '6602-brown-m', '9655-white-f'],
  },
  {
    title: 'Akhir pekan',
    caption:
      'Tawarkan pilihan untuk jalan santai, dari tas mini dua warna sampai hobo yang leluasa dibawa di bahu.',
    ids: ['h001-4-white-xs', 'gy202603-pink-f', 'ds-19-black-m'],
  },
  {
    title: 'Motif & tekstur',
    caption:
      'Letakkan anyaman merah anggur di antara dua motif geometris agar pelanggan bisa membandingkan tekstur dan bentuknya.',
    ids: ['gy202601-brown-l', 'b00102-2-winered-m', 'gy202602-brown-l'],
  },
];

type Props = {
  products: Product[];
  onQuote: (ids: string[]) => void;
  onRestock: () => void;
  onView: (id: string, trigger: HTMLButtonElement) => void;
};

export function ShopAssortment({
  products,
  onQuote,
  onView,
  onRestock,
}: Props) {
  const [choice, choose] = useState(0);
  const catalog = new Map(
    products.filter((p) => p.image).map((p) => [p.id, p]),
  );
  // Never use a bundled fallback to advertise a model removed from the live catalog.
  const available = edits.filter((edit) =>
    edit.ids.every((id) => {
      const model = catalog.get(id);
      const original = originals.find((item) => item.id === id);
      return (
        model &&
        original &&
        model.name === original.name &&
        model.image === original.image
      );
    }),
  );
  const edit = available[choice] ?? available[0];
  return (
    <section
      className="shop-edit section-wrap"
      id="kemitraan"
      aria-labelledby="shop-edit-title"
    >
      <div className="shop-edit-intro">
        <p className="atelier-label">Grosir langsung dari pabrik</p>
        <h2 id="shop-edit-title">
          Coba satu dulu.
          <br />
          <em>Tambah saat laku.</em>
        </h2>
        <p>
          Harga grosir berlaku mulai 1 pcs untuk koleksi LOONG JUMP. Pilih model
          sesuai pelanggan toko Anda, lalu cek stok warna sebelum memesan lagi.
        </p>
        <button
          className="text-link"
          onClick={onRestock}
          aria-haspopup="dialog"
        >
          Cek stok untuk pesan ulang <ArrowUpRight size={17} />
        </button>
      </div>
      {edit && (
        <div className="shop-edit-looks">
          <p className="atelier-label">Ide untuk etalase toko</p>
          <fieldset className="shop-edit-choices" aria-label="Tema etalase">
            {available.map((option, index) => (
              <button
                key={option.title}
                aria-pressed={edit === option}
                onClick={() => choose(index)}
              >
                {option.title}
              </button>
            ))}
          </fieldset>
          <div aria-live="polite" aria-atomic="true">
            <div className="shop-edit-models">
              {edit.ids.map((id) => {
                const model = catalog.get(id)!;
                return (
                  <button
                    key={id}
                    aria-haspopup="dialog"
                    aria-label={`Lihat detail ${model.name}`}
                    onClick={(event) => onView(id, event.currentTarget)}
                  >
                    <img
                      {...responsiveImage(
                        model.image!,
                        '(max-width: 850px) 28vw, 17vw',
                      )}
                      alt=""
                      width="512"
                      height="512"
                      loading="lazy"
                    />
                    <span>{model.name.split(' · ')[0]}</span>
                  </button>
                );
              })}
            </div>
            <p>{edit.caption}</p>
          </div>
          <button
            className="text-link"
            onClick={() => onQuote(edit.ids)}
            aria-haspopup="dialog"
          >
            Minta harga ketiga model <ArrowRight size={17} />
          </button>
        </div>
      )}
      <div className="shop-edit-partner">
        <p>
          <strong>Sering pesan untuk toko?</strong> Setelah akun pemesanan
          disetujui dan diaktifkan, Anda bisa melihat harga grosir dan stok
          produk di katalog distributor.
        </p>
        <a href="https://admin.loongjump.com/distributor/apply">
          Lihat syarat kemitraan <ArrowUpRight size={16} />
        </a>
      </div>
    </section>
  );
}
