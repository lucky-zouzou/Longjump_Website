import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
import { WholesaleLayout } from '@/components/wholesale-layout';
import { QuoteEntry } from '@/components/quote-entry';
import { getLiveProducts, getPublishedContent } from '@/lib/server-catalog';
export const dynamic = 'force-dynamic';
export const metadata = pageMetadata(
  'Kabar Koleksi & Cerita Pabrik Tas | LOONG JUMP',
  'Kabar koleksi tas, cerita dari pabrik, dan ide untuk toko atau brand Anda. Ikuti perkembangan LOONG JUMP di sini.',
  '/news',
);
export default async function News() {
  const rows = (await getPublishedContent()).filter((c) => c.kind === 'news');
  return (
    <WholesaleLayout>
      <div className="article-page journal">
        <p className="eyebrow">KABAR LOONG JUMP</p>
        <h1>Kabar dari pabrik</h1>
        {rows.length ? (
          rows.map((c) => (
            <article key={c.id}>
              <h2>
                <a href={`/news/${c.id}`}>{c.title}</a>
              </h2>
              <p>{c.body.slice(0, 250)}</p>
              <a href={`/news/${c.id}`}>Baca selengkapnya ↗</a>
              <hr />
            </article>
          ))
        ) : (
          <article className="journal-guide">
            <p className="guide-overline">Panduan toko</p>
            <h2>Tiga catatan sebelum menambah stok</h2>
            <p>
              <strong>Model.</strong> Catat kode tas yang sering dicoba
              pelanggan. Tandai model itu di katalog agar Anda tidak perlu
              mencari ulang.
            </p>
            <p>
              <strong>Warna.</strong> Bedakan warna yang terjual dari warna yang
              sering ditanyakan tetapi belum ada di etalase.
            </p>
            <p>
              <strong>Pengiriman.</strong> Siapkan jumlah per model dan kota
              tujuan. Bandingkan ongkir dengan pilihan ambil di toko sebelum
              memesan.
            </p>
            <Link href="/#kemitraan" prefetch={false}>
              Lihat panduan grosir ↗
            </Link>
          </article>
        )}
        <aside className="journal-inquiry">
          <h2>Lengkapi etalase toko Anda</h2>
          <p>
            Coba satu tas dengan harga grosir. Minta katalog untuk membandingkan
            model sebelum memilih.
          </p>
          <QuoteEntry
            products={await getLiveProducts()}
            label="Minta katalog & harga"
          />
          <Link prefetch={false} href="/#koleksi">
            Lihat koleksi ↗
          </Link>
        </aside>
      </div>
    </WholesaleLayout>
  );
}
