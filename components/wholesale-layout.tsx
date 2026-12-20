import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand-logo';
import { servicePages } from '@/lib/service-content';
import { siteConfig } from '@/lib/site-content';
import './wholesale-layout.css';

export function WholesaleLayout({
  children,
  active,
}: {
  children: ReactNode;
  active?: string;
}) {
  return (
    <div className="wholesale-guide">
      <header>
        <Link
          prefetch={false}
          className="guide-brand"
          href="/"
          aria-label="Beranda LOONG JUMP"
        >
          <BrandLogo />
        </Link>
        <nav aria-label="Koleksi dan layanan">
          <Link prefetch={false} href="/#koleksi">
            Koleksi
          </Link>
          {servicePages.map((page) => (
            <Link
              prefetch={false}
              key={page.slug}
              href={`/layanan/${page.slug}`}
              aria-current={active === page.slug ? 'page' : undefined}
            >
              {page.navLabel}
            </Link>
          ))}
        </nav>
      </header>
      <main>{children}</main>
      <footer>
        <div>
          <strong>Tim penjualan · {siteConfig.salesCompanyName}</strong>
          <p>{siteConfig.serviceHours}</p>
          <a href={`mailto:${siteConfig.businessEmail}`}>
            {siteConfig.businessEmail}
          </a>
        </div>
        <div>
          <p>
            Produksi oleh {siteConfig.factoryCompanyName} di{' '}
            {siteConfig.factoryLocation}.
          </p>
          <p>
            Penjualan dan produksi dikelola oleh dua badan hukum berbeda dalam
            satu grup.
          </p>
          <Link prefetch={false} href="/privasi">
            Privasi
          </Link>
        </div>
      </footer>
    </div>
  );
}
