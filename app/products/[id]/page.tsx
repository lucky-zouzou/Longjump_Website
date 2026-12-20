// CMS images may use owner-selected HTTPS hosts. URLs are validated when saved.
/* oxlint-disable next/no-img-element */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { QuoteEntry } from '@/components/quote-entry';
import { WholesaleLayout } from '@/components/wholesale-layout';
import { getLiveProducts } from '@/lib/server-catalog';
import { getWhatsAppUrl, siteConfig } from '@/lib/site-content';
import { productPresentation } from '@/lib/product-presentation';
import { categoryLabels } from '@/lib/catalog';
import { responsiveImage, detailImageSizes } from '@/lib/images';
import {
  pageMetadata,
  breadcrumbSchema,
  serializeJsonLd,
  absoluteUrl,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const p = (await getLiveProducts()).find((c) => c.id === id);
  if (!p)
    return {
      title: 'Produk tidak ditemukan | LOONG JUMP',
      robots: { index: false },
    };
  const { name, tip } = productPresentation(p);
  return pageMetadata(
    `${p.name} · ${categoryLabels[p.category] || 'Tas'} Grosir | LOONG JUMP`,
    tip
      ? `${name}. ${tip} Harga grosir mulai 1 pcs. Cek stok dan ongkir.`
      : `${p.description.slice(0, 110)} Tanyakan harga grosir mulai 1 pcs dan pengiriman dari Indonesia.`,
    `/products/${encodeURIComponent(p.id)}`,
    p.image || undefined,
  );
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const products = await getLiveProducts();
  const p = products.find((c) => c.id === id);
  if (!p) notFound();
  const { name, code, category, description, tip } = productPresentation(p);
  const path = `/products/${encodeURIComponent(p.id)}`;
  const whatsapp = getWhatsAppUrl(
    `Halo tim LOONG JUMP, saya tertarik dengan ${name} (ref. ${code}) untuk toko saya. Boleh saya cek harga grosir, stok warna, dan ongkir?`,
  );
  const related = products
    .filter(
      (item) => item.id !== p.id && item.image && item.category === p.category,
    )
    .slice(0, 4);
  return (
    <WholesaleLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Product',
                name: p.name,
                description: tip ? `${name}. ${tip}` : p.description,
                sku: p.id,
                brand: { '@type': 'Brand', name: 'LOONG JUMP' },
                url: absoluteUrl(path),
                ...(p.image ? { image: absoluteUrl(p.image) } : {}),
              },
              breadcrumbSchema([
                { name: 'Koleksi LOONG JUMP', path: '/' },
                { name: p.name, path },
              ]),
            ],
          }),
        }}
      />
      <section
        className={`guide-split guide-product${p.image ? '' : ' guide-reference'}`}
        aria-labelledby="product-title"
      >
        {p.image && (
          <div className="guide-product-photo">
            <img
              {...responsiveImage(p.image, detailImageSizes)}
              alt={p.name}
              fetchPriority="high"
            />
          </div>
        )}
        <div>
          <p className="guide-overline">
            {category} · Ref. {code}
          </p>
          <h1 id="product-title">{name}</h1>
          <p className="guide-price">Harga grosir mulai 1 pcs</p>
          <p className="guide-intro">
            {tip ||
              'Cek pilihan warna, stok, dan ongkir ke toko Anda sebelum memesan.'}
          </p>
          <QuoteEntry
            products={products}
            productId={p.id}
            label="Minta harga & cek stok"
          >
            <p className="guide-hint">
              Langsung dari pabrik kami di {siteConfig.factoryLocation}. Model
              ini otomatis masuk daftar untuk cek harga dan ongkir. Tanpa
              pembayaran.
            </p>
            {whatsapp && (
              <a
                className="guide-link"
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
              >
                Tanya lewat WhatsApp{' '}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
            {description && <p className="guide-description">{description}</p>}
          </QuoteEntry>
        </div>
      </section>
      <section className="guide-section" aria-labelledby="product-next">
        <div className="guide-next">
          <h2 id="product-next">Pilih untuk etalase Anda.</h2>
          <Link prefetch={false} className="guide-link" href="/#koleksi">
            Lihat semua model <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        {related.length > 0 && (
          <div className="guide-models">
            {related.map((item) => {
              const label = productPresentation(item);
              return (
                <Link
                  prefetch={false}
                  key={item.id}
                  href={`/products/${encodeURIComponent(item.id)}`}
                >
                  <img
                    {...responsiveImage(
                      item.image!,
                      '(max-width: 680px) 44vw, (max-width: 1440px) 22vw, 300px',
                    )}
                    loading="lazy"
                    alt=""
                  />
                  <span>{label.code}</span>
                  <h3>{label.name}</h3>
                </Link>
              );
            })}
          </div>
        )}
        <div className="guide-contact">
          <Link
            prefetch={false}
            className="guide-link"
            href="/layanan/grosir-tas"
          >
            Cara belanja grosir <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link
            prefetch={false}
            className="guide-link"
            href="/layanan/tas-custom-oem"
          >
            Mau buat tas dengan merek sendiri?{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </WholesaleLayout>
  );
}
