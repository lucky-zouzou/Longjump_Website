import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { QuoteEntry } from '@/components/quote-entry';
import { WholesaleLayout } from '@/components/wholesale-layout';
import { responsiveImage } from '@/lib/images';
import { getLiveProducts } from '@/lib/server-catalog';
import { servicePages } from '@/lib/service-content';
import { pageMetadata, breadcrumbSchema, serializeJsonLd } from '@/lib/seo';
import { factoryMapsUrl, getWhatsAppUrl } from '@/lib/site-content';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const page = servicePages.find((p) => p.slug === slug);
  return page
    ? pageMetadata(page.title, page.description, `/layanan/${slug}`, page.image)
    : {
        title: 'Halaman tidak ditemukan | LOONG JUMP',
        robots: { index: false },
      };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const page = servicePages.find((p) => p.slug === slug);
  if (!page) notFound();
  const products = await getLiveProducts();
  const whatsapp = getWhatsAppUrl(page.message);
  const isFactory = slug === 'pabrik-tas-yogyakarta';
  const isOem = slug === 'tas-custom-oem';
  return (
    <WholesaleLayout active={slug}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbSchema([
              { name: 'Beranda', path: '/' },
              {
                name: `${page.heading} ${page.emphasis}`,
                path: `/layanan/${slug}`,
              },
            ]),
          ),
        }}
      />
      <section
        className="guide-split guide-service"
        aria-labelledby="service-title"
      >
        <div>
          <p className="guide-overline">{page.label}</p>
          <h1 id="service-title">
            {page.heading} <em>{page.emphasis}</em>
          </h1>
          <p className="guide-intro">{page.intro}</p>
          <QuoteEntry
            products={products}
            label={page.action}
            topic={isOem ? 'OEM & Custom' : 'Grosir'}
          />
          <p className="guide-hint">{page.hint}</p>
          <Link
            prefetch={false}
            className="guide-link"
            href={page.secondary.href}
          >
            {page.secondary.label}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <figure>
          {/* Bundled images use the same pre-generated WebP variants as the home page. */}
          {/* oxlint-disable-next-line next/no-img-element */}
          <img
            {...responsiveImage(
              page.image,
              '(max-width: 800px) 90vw, (max-width: 1440px) 45vw, 640px',
            )}
            alt={page.alt}
            fetchPriority="high"
          />
          {slug !== 'grosir-tas' && (
            <figcaption>
              Referensi proses produksi. Lokasi pengambilan gambar tidak
              dicantumkan.
            </figcaption>
          )}
        </figure>
      </section>
      <section className="guide-section" aria-labelledby="service-guide">
        <h2 id="service-guide">{page.guide}</h2>
        <div className="guide-columns">
          {page.sections.map((section, index) => (
            <div key={section.heading}>
              <span aria-hidden="true">0{index + 1}</span>
              <h3>{section.heading}</h3>
              <p>{section.text}</p>
            </div>
          ))}
        </div>
        <div className="guide-contact">
          <div>
            <p>{page.note}</p>
            {isFactory && (
              <a
                className="guide-link"
                href={factoryMapsUrl}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin size={16} aria-hidden="true" /> Buka di Google Maps
              </a>
            )}
          </div>
          {whatsapp && (
            <a
              className="guide-link"
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              {page.chat}
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </section>
    </WholesaleLayout>
  );
}
