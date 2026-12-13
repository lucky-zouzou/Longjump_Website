'use client';
// Keep the existing responsive image pipeline and semantic grouping of the storefront.
/* oxlint-disable next/no-img-element, jsx-a11y/prefer-tag-over-role */

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ClipboardList,
  Factory,
  ArrowRight,
  ArrowDown,
  Bookmark,
  Search,
  Store,
  Truck,
  Menu,
  MessageCircle,
  PackageCheck,
  Plus,
  Scissors,
  ZoomIn,
} from 'lucide-react';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { DailyPromotion, FactoryCommunity } from '@/components/engagement';
import { FactoryGallery, ProcessVideos } from '@/components/factory-gallery';

import {
  siteConfig,
  type Product,
  type InquiryTopic,
} from '@/lib/site-content';
import {
  restoreSelection,
  selectionStorageKey,
  type InquiryItem,
} from '@/lib/inquiry';
import {
  InquiryDialog,
  type DeliveryPreference,
} from '@/components/inquiry-dialog';
import { ProductDetails } from '@/components/product-details';
import { WholesaleFaq } from '@/components/wholesale-faq';
import { CollectionPreview } from '@/components/collection-preview';
import { collectionSeries, categoryLabels, filterCatalog } from '@/lib/catalog';
import { HeroFilm } from '@/components/hero-film';
import { BusinessContact } from '@/components/business-contact';
import { BrandLogo } from '@/components/brand-logo';
import { responsiveImage, catalogImageSizes } from '@/lib/images';
import {
  CustomerChat,
  PublishedBanner,
  PublishedUpdates,
  type PublicData,
} from '@/components/operations-public';

const primaryNav = [
  ['Koleksi', '#koleksi'],
  ['Harga Grosir', '#kemitraan'],
  ['OEM & Custom', '#oem'],
  ['Pabrik Kami', '#pabrik'],
  ['Promo', '#promo'],
  ['Kontak', '#kontak'],
];
const nav = [
  ...primaryNav,
  ['Cara Pesan', '#cara-pengadaan'],
  ['Komunitas', '#komunitas'],
  ['Kabar Kami', '/news'],
];
const pageSize = 8;
// Lead with the model featured in the factory campaign when published.
const coverModels = ['6602-brown-m', 'b00102-2-winered-m', 'ds-4-beige-s'];

type ModelContext = {
  registerTool: (
    tool: {
      name: string;
      description: string;
      inputSchema: object;
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
      execute: (input: unknown) => unknown;
    },
    options: { signal: AbortSignal },
  ) => void | Promise<void>;
};

export default function Storefront({
  initialCatalog,
}: {
  initialCatalog: Product[];
}) {
  const products = initialCatalog;
  const [publicData, setPublicData] = useState<PublicData | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/public/content', { signal: abort.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) return;
        const data = (await r.json()) as PublicData;
        if (!abort.signal.aborted) setPublicData(data);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    const hero = document.getElementById('home');
    if (!hero || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPastHero(!entry.isIntersecting),
      { rootMargin: '-72px 0px 0px' },
    );
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [promotionContext, setPromotionContext] = useState('');
  const [delivery, setDelivery] = useState<DeliveryPreference>('');
  const [limit, setLimit] = useState(pageSize);
  const [topic, setTopic] = useState<InquiryTopic>('Grosir');
  const [selectedItems, setSelectedItems] = useState<InquiryItem[]>([]);
  const [selectionReady, setSelectionReady] = useState(false);
  const [selectionStatus, setSelectionStatus] = useState('');
  const [detailProductId, setDetailProductId] = useState<string | null>(null);
  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');
  const [seriesId, setSeriesId] = useState<string | null>(null);
  const categories = ['Semua', ...new Set(products.map((p) => p.category))];
  const visibleProducts = filterCatalog(category, seriesId, products).filter(
    (item) =>
      `${item.name} ${item.description} ${item.category} ${item.id}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const availableSeries = useMemo(
    () =>
      collectionSeries
        .map((s) => ({
          ...s,
          count: products.filter((p) => s.productIds.includes(p.id)).length,
        }))
        .filter((s) => s.count > 0),
    [products],
  );
  const activeSeries = availableSeries.find((series) => series.id === seriesId);
  const illustratedProducts = visibleProducts.filter(
    (item) => item.image !== null,
  );
  const displayProducts =
    category === 'Semua' && !seriesId && !search.trim()
      ? [
          ...coverModels.flatMap((id) =>
            illustratedProducts.filter((p) => p.id === id),
          ),
          ...illustratedProducts.filter((p) => !coverModels.includes(p.id)),
        ]
      : illustratedProducts;
  const referenceProducts = visibleProducts.filter(
    (item) => item.image === null,
  );

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeDesktopMenu = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', closeDesktopMenu);
    return () => desktop.removeEventListener('change', closeDesktopMenu);
  }, []);

  // Hydration restores browser-only visibility and persisted selection.
  /* oxlint-disable react/react-compiler */

  function chooseSeries(id: string | null) {
    setLimit(pageSize);
    setSeriesId(id);
  }
  function chooseCategory(value: string) {
    setLimit(pageSize);
    setCategory(value);
  }

  const addSelection = useCallback(
    (id: string) => {
      setSelectedItems((items) =>
        items.some((item) => item.productId === id)
          ? items
          : [...items, { productId: id, quantity: '1' }],
      );
      setSelectionStatus(
        `${products.find((item) => item.id === id)?.name} ditambahkan ke daftar penawaran.`,
      );
    },
    [products],
  );
  function toggleSelection(id: string) {
    const exists = selectedItems.some((item) => item.productId === id);
    if (exists) {
      setSelectedItems((items) =>
        items.filter((item) => item.productId !== id),
      );
      setSelectionStatus(
        `${products.find((item) => item.id === id)?.name} dihapus dari daftar.`,
      );
    } else addSelection(id);
  }
  const startInquiry = useCallback(
    (
      nextTopic: InquiryTopic = 'Grosir',
      nextProduct: string | null = null,
      context = '',
    ) => {
      if (nextProduct && products.some((item) => item.id === nextProduct))
        addSelection(nextProduct);
      setPromotionContext(context);
      setTopic(nextTopic);
      setDetailProductId(null);
      setInquiryOpen(true);
    },
    [products, addSelection],
  );
  useEffect(() => {
    try {
      setSelectedItems(
        restoreSelection(localStorage.getItem(selectionStorageKey), products),
      );
    } catch {
      /* Selection still works when browser storage is unavailable. */
    }
    setSelectionReady(true);
  }, [products]);
  /* oxlint-enable react/react-compiler */
  useEffect(() => {
    if (!selectionReady) return;
    try {
      if (selectedItems.length)
        localStorage.setItem(
          selectionStorageKey,
          JSON.stringify(selectedItems),
        );
      else localStorage.removeItem(selectionStorageKey);
    } catch {
      /* Device storage is optional; never block an inquiry. */
    }
  }, [selectedItems, selectionReady]);
  useEffect(() => {
    const context = (document as Document & { modelContext?: ModelContext })
      .modelContext;
    if (!context?.registerTool) return;
    const lifecycle = new AbortController();
    const tools = [
      {
        name: 'read_wholesale_catalog',
        description:
          'Read the displayed LOONG JUMP product catalog, editorial series, and available inquiry contact channels. Prices and inventory require contacting the supplier.',
        inputSchema: {
          type: 'object',
          properties: {},
          additionalProperties: false,
        },
        annotations: { readOnlyHint: true, untrustedContentHint: false },
        execute: (input: unknown) => {
          if (
            !input ||
            typeof input !== 'object' ||
            Array.isArray(input) ||
            Object.keys(input).length
          )
            throw new Error('Expected an empty object.');
          return { products, series: availableSeries, contact: siteConfig };
        },
      },
      {
        name: 'start_wholesale_inquiry',
        description:
          'Open the visible wholesale or OEM inquiry dialog, optionally for one displayed product. This opens a draft only; the buyer must review and explicitly submit the inquiry form. It does not submit a request or order.',
        inputSchema: {
          type: 'object',
          properties: {
            topic: { type: 'string', enum: ['Grosir', 'OEM & Custom'] },
            productId: { type: 'string', enum: products.map((p) => p.id) },
          },
          required: ['topic'],
          additionalProperties: false,
        },
        annotations: { readOnlyHint: false, untrustedContentHint: false },
        execute: (input: unknown) => {
          if (!input || typeof input !== 'object' || Array.isArray(input))
            throw new Error('Expected an object.');
          const data = input as Record<string, unknown>;
          if (
            Object.keys(data).some(
              (k) => !['topic', 'productId'].includes(k),
            ) ||
            !['Grosir', 'OEM & Custom'].includes(String(data.topic)) ||
            (data.productId !== undefined &&
              (typeof data.productId !== 'string' ||
                !products.some((p) => p.id === data.productId)))
          )
            throw new Error('Invalid inquiry topic or product.');
          startInquiry(
            data.topic as InquiryTopic,
            data.productId as string | undefined,
          );
          return new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                resolve({
                  status: 'inquiry_dialog_open',
                  topic: data.topic,
                  productId: data.productId ?? null,
                  messageSent: false,
                }),
              ),
            ),
          );
        },
      },
    ];
    for (const tool of tools) {
      try {
        void Promise.resolve(
          context.registerTool(tool, { signal: lifecycle.signal }),
        ).catch(() => {});
      } catch {
        /* Browsers without this optional capability retain the visible inquiry flow. */
      }
    }
    return () => lifecycle.abort();
  }, [products, availableSeries, startInquiry]);

  return (
    <div className="showroom">
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>
      <header className="atelier-header">
        <div className="atelier-inner">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger className="atelier-menu" aria-label="Buka menu">
              <Menu size={23} />
            </SheetTrigger>
            <SheetContent className="mobile-sheet">
              <SheetHeader>
                <SheetTitle>LOONG JUMP</SheetTitle>
                <SheetDescription>
                  Grosir & Tas Custom · Indonesia
                </SheetDescription>
              </SheetHeader>
              <nav aria-label="Navigasi seluler">
                {nav.map(([label, href]) => (
                  <SheetClose
                    key={href}
                    nativeButton={false}
                    render={<a href={href} aria-label={label} />}
                  >
                    {label}
                    <ArrowUpRight size={18} />
                  </SheetClose>
                ))}
              </nav>
              <p>
                Better life,
                <br />
                <em>easy going.</em>
              </p>
            </SheetContent>
          </Sheet>
          <a
            className="atelier-brand"
            href="#home"
            aria-label="LOONG JUMP beranda"
          >
            <BrandLogo />
          </a>
          <nav aria-label="Navigasi utama" className="atelier-nav">
            {primaryNav.map(([label, href]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
          <button
            className="atelier-contact"
            onClick={() => startInquiry()}
            aria-haspopup="dialog"
          >
            {selectedItems.length ? (
              <ClipboardList size={18} />
            ) : (
              <MessageCircle size={18} />
            )}
            <span>
              {selectedItems.length
                ? `Penawaran (${selectedItems.length})`
                : 'Hubungi Kami'}
            </span>
          </button>
        </div>
      </header>
      <main id="main">
        <section
          id="home"
          className="atelier-hero"
          aria-labelledby="atelier-title"
        >
          <figure className="atelier-scene">
            <picture>
              <source
                media="(max-width: 760px)"
                srcSet="/images/showroom/factory-1200.webp 1200w, /images/showroom/factory-1480.webp 1480w"
                sizes="162vw"
              />
              <img
                src="/images/showroom/factory-1920.webp"
                srcSet="/images/showroom/factory-1200.webp 1200w, /images/showroom/factory-1480.webp 1480w, /images/showroom/factory-1920.webp 1920w"
                sizes="100vw"
                width={1920}
                height={768}
                alt="Ilustrasi penjahitan panel tas di samping tas tangan cokelat"
                fetchPriority="high"
              />
            </picture>
            <figcaption>Ilustrasi AI</figcaption>
          </figure>
          <div className="atelier-inner">
            <div className="atelier-copy">
              <p className="atelier-label">
                Toko Pabrik · {siteConfig.factoryLocation}
              </p>
              <h1 id="atelier-title">
                Tas grosir
                <br />
                dari <em>pabrik kami.</em>
              </h1>
              <p className="atelier-intro">
                Harga grosir mulai 1&nbsp;pcs. Kami juga membuat tas OEM untuk
                merek Anda.
              </p>
              <div className="atelier-actions">
                <button
                  className="atelier-primary"
                  onClick={() => startInquiry()}
                  aria-haspopup="dialog"
                >
                  Minta Katalog & Harga <ArrowRight size={19} />
                </button>
                <a href="#koleksi">
                  Lihat Koleksi <ArrowDown size={16} />
                </a>
              </div>
              <a className="atelier-proof" href="#pabrik">
                <span>
                  <strong>
                    {siteConfig.factoryAreaM2.toLocaleString('id-ID')}{' '}
                    <small>m²</small>
                  </strong>
                  Pabrik sendiri
                </span>
                <span>
                  <strong>
                    {siteConfig.teamExperienceYears} <small>tahun</small>
                  </strong>
                  Pengalaman tim teknis
                </span>
                <span>
                  <strong>{siteConfig.storesServedMoreThan}+</strong>
                  Toko yang dilayani
                </span>
              </a>
            </div>
          </div>
        </section>
        <nav className="atelier-services" aria-label="Layanan toko pabrik">
          <div className="atelier-inner">
            <ProcessVideos onInquiry={() => startInquiry('Grosir')} />
            <button
              onClick={() => startInquiry('OEM & Custom')}
              aria-haspopup="dialog"
            >
              <Scissors />
              <span>
                <strong>Pemesanan tas OEM</strong>
                <small>Konsultasikan desain Anda</small>
              </span>
            </button>
            <button
              onClick={() => {
                setDelivery('Ambil di toko');
                startInquiry();
              }}
              aria-haspopup="dialog"
            >
              <Store />
              <span>
                <strong>Ambil di toko</strong>
                <small>Tanyakan lokasi & jadwal</small>
              </span>
            </button>
            <button
              onClick={() => {
                setDelivery('Pengiriman lokal cepat');
                startInquiry();
              }}
              aria-haspopup="dialog"
            >
              <Truck />
              <span>
                <strong>Pengiriman lokal cepat</strong>
                <small>Cek ongkir ke kota Anda</small>
              </span>
            </button>
          </div>
        </nav>
        {publicData && <PublishedBanner content={publicData.content} />}
        <section
          className="collection section-wrap"
          id="koleksi"
          aria-labelledby="showroom-collection"
        >
          <div className="atelier-catalog">
            <div>
              <p className="atelier-label">Koleksi LOONG JUMP</p>
              <h2 id="showroom-collection">Pilihan untuk toko Anda</h2>
            </div>
            <button
              className="atelier-consult"
              onClick={() => startInquiry()}
              aria-haspopup="dialog"
            >
              Minta katalog & harga grosir <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="atelier-tools">
            <label>
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                aria-label="Cari model atau kode tas"
                value={search}
                onChange={(e) => {
                  setLimit(pageSize);
                  setSearch(e.target.value);
                }}
                placeholder="Cari model atau kode tas"
                aria-controls="catalog-models"
              />
            </label>
            <select
              className="atelier-category"
              aria-label="Kategori tas"
              value={category}
              onChange={(e) => chooseCategory(e.target.value)}
              aria-controls="catalog-models"
            >
              {categories.map((value) => (
                <option key={value} value={value}>
                  {value === 'Semua'
                    ? 'Semua kategori'
                    : categoryLabels[value] || value}
                </option>
              ))}
            </select>
            {availableSeries.length > 0 && (
              <select
                aria-label="Jelajahi seri koleksi"
                value={seriesId || ''}
                onChange={(e) => chooseSeries(e.target.value || null)}
                aria-controls="catalog-models"
              >
                <option value="">Semua seri</option>
                {availableSeries.map((series) => (
                  <option key={series.id} value={series.id}>
                    {series.title} ({series.count})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="collection-toolbar">
            <div
              className="collection-filters"
              role="group"
              aria-label="Kategori tas"
            >
              {categories.map((value) => (
                <button
                  key={value}
                  onClick={() => chooseCategory(value)}
                  aria-pressed={category === value}
                  aria-controls="catalog-models"
                >
                  {value === 'Semua'
                    ? 'Semua Model'
                    : categoryLabels[value] || value}
                </button>
              ))}
            </div>
            <span className="collection-count" role="status">
              {visibleProducts.length} model
            </span>
          </div>
          {activeSeries && (
            <div className="active-series">
              <span>{activeSeries.description}</span>
              <button onClick={() => chooseSeries(null)}>
                Hapus filter seri ×
              </button>
            </div>
          )}
          <div id="catalog-models">
            {visibleProducts.length === 0 && (
              <div className="catalog-empty">
                <h3>Model belum ditemukan.</h3>
                <p>
                  Coba kata kunci lain atau bagikan kebutuhan Anda agar tim
                  dapat memberi rekomendasi.
                </p>
                <button
                  className="text-link"
                  onClick={() => {
                    setSearch('');
                    setSeriesId(null);
                    chooseCategory('Semua');
                  }}
                >
                  Tampilkan semua model
                </button>
                <button className="text-link" onClick={() => startInquiry()}>
                  Minta rekomendasi <ArrowUpRight size={16} />
                </button>
              </div>
            )}
            {illustratedProducts.length > 0 && (
              <div className="product-grid catalog-photo-grid">
                {displayProducts.slice(0, limit).map((item) => {
                  const selected = selectedItems.some(
                    (row) => row.productId === item.id,
                  );
                  return (
                    <article className="product-card" key={item.id}>
                      <button
                        className="product-image"
                        onClick={() => setDetailProductId(item.id)}
                        aria-label={`Lihat detail ${item.name}`}
                        aria-haspopup="dialog"
                      >
                        <img
                          {...responsiveImage(item.image!, catalogImageSizes)}
                          alt={item.name}
                          width="1024"
                          height="1024"
                          loading="lazy"
                        />
                        <span className="product-quick">
                          <ZoomIn size={19} />
                        </span>
                      </button>
                      <div className="product-meta">
                        <span>
                          {categoryLabels[item.category] || item.category}
                        </span>
                        <span>
                          {item.name.split(' · ')[1] || item.id.toUpperCase()}
                        </span>
                      </div>
                      <h3>
                        <a href={`/products/${encodeURIComponent(item.id)}`}>
                          {item.name.split(' · ')[0]}
                        </a>
                      </h3>
                      <div className="product-card-actions">
                        <button
                          className="product-quote"
                          onClick={() => startInquiry('Grosir', item.id)}
                          aria-label={`Minta harga grosir untuk ${item.name}`}
                          aria-haspopup="dialog"
                        >
                          <span>Minta harga</span>
                          <ArrowUpRight size={16} />
                        </button>
                        <button
                          className="product-save"
                          aria-pressed={selected}
                          title={
                            selected
                              ? 'Hapus dari daftar penawaran'
                              : 'Simpan di daftar penawaran'
                          }
                          aria-label={`${selected ? 'Hapus' : 'Tambah'} ${item.name} ${selected ? 'dari' : 'ke'} daftar penawaran`}
                          onClick={() => toggleSelection(item.id)}
                        >
                          <Bookmark
                            size={18}
                            fill={selected ? 'currentColor' : 'none'}
                          />
                          <span className="sr-only">
                            {selected ? 'Tersimpan' : 'Simpan pilihan'}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {illustratedProducts.length > limit && (
              <div className="atelier-more">
                <span aria-live="polite">
                  {limit} dari {illustratedProducts.length} model
                </span>
                <button
                  onClick={() => setLimit((current) => current + pageSize)}
                  aria-controls="catalog-models"
                >
                  Lihat lebih banyak <Plus size={16} />
                </button>
              </div>
            )}
            {referenceProducts.length > 0 && (
              <section
                className="catalog-references"
                aria-labelledby="catalog-references-heading"
              >
                <div className="catalog-reference-intro">
                  <h3 id="catalog-references-heading">
                    {illustratedProducts.length
                      ? 'Pilihan lain di toko resmi'
                      : 'Pilihan model'}
                  </h3>
                  <p>
                    Temukan model lainnya di bawah ini. Foto dan pilihan terbaru
                    dapat Anda lihat di toko resmi kami.
                  </p>
                </div>
                <div className="catalog-reference-grid">
                  {referenceProducts.map((item) => {
                    const selected = selectedItems.some(
                      (row) => row.productId === item.id,
                    );
                    return (
                      <article className="catalog-reference-card" key={item.id}>
                        <div className="reference-meta">
                          <span>
                            {categoryLabels[item.category] || item.category}
                          </span>
                          <span>REF. {item.id}</span>
                        </div>
                        <h4>
                          <a href={`/products/${encodeURIComponent(item.id)}`}>
                            {item.name}
                          </a>
                        </h4>
                        <p>{item.description}</p>
                        <div className="reference-actions">
                          <button
                            className="product-quote"
                            onClick={() => startInquiry('Grosir', item.id)}
                            aria-label={`Minta harga grosir untuk ${item.name}`}
                            aria-haspopup="dialog"
                          >
                            <MessageCircle size={18} />
                            <span>Minta Harga Grosir</span>
                          </button>
                          <button
                            className="product-save"
                            aria-pressed={selected}
                            aria-label={`${selected ? 'Hapus' : 'Tambah'} ${item.name} ${selected ? 'dari' : 'ke'} daftar penawaran`}
                            onClick={() => toggleSelection(item.id)}
                          >
                            {selected ? (
                              <Check size={17} />
                            ) : (
                              <Plus size={17} />
                            )}
                            <span>
                              {selected ? 'Tersimpan' : 'Simpan pilihan'}
                            </span>
                          </button>
                          <a
                            className="reference-shop-link"
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Toko Resmi <ArrowUpRight size={15} />
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
          {visibleProducts.length > pageSize && (
            <details className="atelier-index">
              <summary>
                Daftar nama dan kode model ({visibleProducts.length})
              </summary>
              <nav aria-label="Daftar kode model">
                {visibleProducts.map((item) => (
                  <a
                    key={item.id}
                    href={`/products/${encodeURIComponent(item.id)}`}
                  >
                    {item.name}
                  </a>
                ))}
              </nav>
            </details>
          )}
          <p className="sr-only" role="status">
            {selectionStatus}
          </p>
          <div
            className={`selection-summary ${selectedItems.length ? 'has-selection' : ''}`}
          >
            <div>
              <ClipboardList size={23} />
              <div>
                <h3>
                  {selectedItems.length
                    ? `${selectedItems.length} model dalam daftar penawaran`
                    : 'Beberapa model. Satu permintaan.'}
                </h3>
                <p>
                  {selectedItems.length
                    ? 'Atur jumlah dan tanyakan semua pilihan Anda sekaligus.'
                    : 'Ketuk ikon penanda pada setiap tas untuk meminta harga beberapa model sekaligus.'}
                </p>
              </div>
            </div>
            <button className="text-link" onClick={() => startInquiry()}>
              {selectedItems.length
                ? 'Lihat Daftar & Minta Harga'
                : 'Minta Rekomendasi'}{' '}
              <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="collection-footer">
            <p>
              Warna, spesifikasi, dan ketersediaan dikonfirmasi saat konsultasi.
            </p>
            <a
              className="text-link"
              href={siteConfig.shopUrl}
              target="_blank"
              rel="noreferrer"
            >
              Lihat Semua di Toko Resmi <ArrowUpRight size={16} />
            </a>
          </div>
        </section>

        <section className="wholesale section-wrap" id="kemitraan">
          <div className="wholesale-intro">
            <p className="eyebrow">KEUNTUNGAN BELANJA LANGSUNG DARI PABRIK</p>
            <h2>
              Harga bersahabat.
              <br />
              <em>Mulai dari satu.</em>
            </h2>
            <p>
              Ambil pesanan di toko atau pilih pengiriman lokal cepat. Tim
              penjualan kami akan mengonfirmasi lokasi dan jadwal pengambilan
              atau mengecek jangkauan, biaya, dan estimasi kirim ke kota Anda.
            </p>
            <button className="text-link" onClick={() => startInquiry()}>
              Tanya tim penjualan <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="wholesale-details">
            <article>
              <span className="detail-number">01</span>
              <div>
                <h3>Satu pcs pun harga grosir.</h3>
                <p>
                  Coba produk terlebih dahulu atau lengkapi koleksi toko. Mulai
                  sesuai kebutuhan, tanpa harus mengambil banyak.
                </p>
              </div>
              <PackageCheck size={24} />
            </article>
            <article>
              <span className="detail-number">02</span>
              <div>
                <h3>Ahli pembuatan tas di dekat Anda.</h3>
                <p>
                  Pabrik seluas{' '}
                  {siteConfig.factoryAreaM2.toLocaleString('id-ID')} m² di
                  Sleman, Yogyakarta. Diskusikan pilihan produk dan pengiriman
                  dari Indonesia bersama tim penjualan kami.
                </p>
              </div>
              <Factory size={24} />
            </article>
            <article>
              <span className="detail-number">03</span>
              <div>
                <h3>
                  Melayani lebih dari {siteConfig.storesServedMoreThan} toko.
                </h3>
                <p>
                  Kami telah melayani toko retail dan grosir tas di Indonesia.
                  Konsultasikan pilihan produk, jumlah, dan harga sesuai
                  kebutuhan bisnis Anda.
                </p>
              </div>
              <MessageCircle size={24} />
            </article>
          </div>
        </section>

        <section className="oem" id="oem">
          <div className="oem-copy">
            <p className="eyebrow">Pemesanan tas OEM</p>
            <h2>
              Koleksi Anda.
              <br />
              <em>Karakter Anda.</em>
            </h2>
            <p>
              Tim teknis kami memiliki pengalaman{' '}
              {siteConfig.teamExperienceYears} tahun dalam pembuatan tas mewah.
              Bawa sketsa atau contoh tas Anda. Kita bisa membahas bahan, warna,
              logo, dan detail jahitannya bersama.
            </p>
            <div className="oem-options">
              <span>Logo & identitas brand</span>
              <span>Material & warna</span>
              <span>Detail & kemasan</span>
            </div>
            <p className="oem-note">
              Opsi kustomisasi, minimum pesanan, sampel, dan waktu produksi
              disepakati sesuai kebutuhan proyek.
            </p>
            <button
              className="button button-white"
              onClick={() => startInquiry('OEM & Custom')}
            >
              Diskusikan Proyek OEM <ArrowUpRight size={18} />
            </button>
          </div>
          <figure className="oem-image oem-image-cba">
            <img
              {...responsiveImage(
                '/images/craft/production-line.webp',
                '(max-width: 767px) 90vw, 50vw',
              )}
              width={1280}
              height={720}
              alt="Pengerjaan komponen tas pada meja produksi"
              loading="lazy"
            />
            <span className="oem-concept-label">REFERENSI PROSES PRODUKSI</span>
            <figcaption>PROSES & KETERAMPILAN · DETAIL PENGERJAAN</figcaption>
          </figure>
        </section>
        <DailyPromotion
          onInquiry={(id, context) => startInquiry('Grosir', id, context)}
        />
        <section className="process section-wrap" id="cara-pengadaan">
          <p className="eyebrow">CARA MENDAPATKAN PENAWARAN</p>
          <ol className="process-grid">
            {[
              [
                '01',
                'Pilih tas atau ceritakan ide Anda',
                'Pilih model dan jumlah yang Anda inginkan. Untuk tas custom, ceritakan desain dan kebutuhan brand Anda.',
              ],
              [
                '02',
                'Kirim permintaan penawaran',
                'Isi kontak dan kota tujuan agar kami bisa menyiapkan penawaran. Nomor permintaan akan muncul setelah formulir terkirim.',
              ],
              [
                '03',
                'Cocokkan detail, lalu pesan',
                'Kami akan menghubungi Anda untuk membahas harga, stok, dan pengiriman. Pesanan dilanjutkan setelah semua detail disepakati.',
              ],
            ].map(([num, title, description]) => (
              <li className="process-step" key={num}>
                <span className="process-number" aria-hidden="true">
                  {num}
                </span>
                <div className="process-copy">
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="service-guides section-wrap"
          aria-labelledby="service-guides-heading"
        >
          <p className="eyebrow">KENALI LAYANAN KAMI</p>
          <h2 id="service-guides-heading">
            Langkah berikutnya, sesuai kebutuhan Anda.
          </h2>
          <div>
            <Link prefetch={false} href="/layanan/grosir-tas">
              <span>01 · UNTUK TOKO & RESELLER</span>
              <h3>Grosir tas mulai 1 pcs</h3>
              <p>
                Cara memilih model, menanyakan harga, dan menyiapkan pesanan.
              </p>
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link prefetch={false} href="/layanan/tas-custom-oem">
              <span>02 · UNTUK BRAND ANDA</span>
              <h3>Tas custom & OEM</h3>
              <p>
                Panduan bahan, logo, sampel, dan pengembangan koleksi sendiri.
              </p>
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link prefetch={false} href="/layanan/pabrik-tas-yogyakarta">
              <span>03 · LEBIH DEKAT DENGAN KAMI</span>
              <h3>Pabrik tas di Yogyakarta</h3>
              <p>
                Kenali pabrik di Sleman dan cara mengatur kunjungan bersama tim.
              </p>
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </section>
        <FactoryGallery onInquiry={() => startInquiry('Grosir')} />

        <section
          className="about section-wrap"
          id="tentang"
          aria-labelledby="brand-heading"
        >
          <div className="about-image atelier-film">
            <HeroFilm />
          </div>
          <div className="about-copy">
            <p className="eyebrow">THE LOONG JUMP PHILOSOPHY</p>
            <h2 id="brand-heading">
              Better life,
              <br />
              <em>easy going.</em>
            </h2>
            <p>
              Terinspirasi estetika Italia, LOONG JUMP menghadirkan siluet
              sederhana, detail yang berkarakter, dan gaya yang terasa dekat.
            </p>
            <p>
              Pilihan untuk keseharian, mudah dipadukan untuk pelanggan butik
              dan mitra bisnis Anda.
            </p>
            <span className="brand-signature">
              <span className="brand-rule" /> ESTETIKA ITALIA. SEMANGAT
              KESEHARIAN.
            </span>
          </div>
        </section>

        <CollectionPreview />
        <FactoryCommunity />

        <WholesaleFaq onInquiry={() => startInquiry()} />

        <BusinessContact onInquiry={() => startInquiry()} />
        {publicData && <PublishedUpdates content={publicData.content} />}
      </main>
      <footer className="footer">
        <div className="footer-main">
          <a className="wordmark" href="#home">
            <BrandLogo />
          </a>
          <p>
            Pabrik lokal. Harga grosir.
            <br />
            Tumbuh bersama usaha Anda.
          </p>
          <nav aria-label="Navigasi footer">
            <Link prefetch={false} href="/privasi">
              Privasi
            </Link>
            {nav.map(([label, href]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
            <a href="#faq">Pertanyaan Umum</a>
            <a href="#koleksi-baru">Koleksi Baru</a>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {siteConfig.salesCompanyName}. All
            rights reserved.
          </span>
          <span>
            Grosir & Tas Custom · Indonesia <span className="brand-rule" />
          </span>
          <a href="#home">Kembali ke atas ↑</a>
        </div>
      </footer>
      <div
        className="wholesale-contact-dock"
        data-past-hero={pastHero}
        hidden={inquiryOpen || !!detailProductId || menuOpen}
        aria-label="Konsultasi grosir"
      >
        <button
          className="button button-primary dock-inquiry"
          onClick={() => startInquiry()}
          aria-haspopup="dialog"
        >
          <ClipboardList size={20} aria-hidden="true" />
          <span>
            {selectedItems.length
              ? `Minta Penawaran (${selectedItems.length})`
              : 'Minta Harga Grosir'}
          </span>
          <ArrowUpRight size={17} aria-hidden="true" />
        </button>
        {publicData ? (
          <CustomerChat
            docked
            settings={publicData.settings}
            onInquiry={() => startInquiry()}
          />
        ) : (
          <button className="dock-help" onClick={() => startInquiry()}>
            Hubungi tim
          </button>
        )}
      </div>
      <ProductDetails
        products={products}
        productId={detailProductId}
        selected={selectedItems.some(
          (item) => item.productId === detailProductId,
        )}
        onClose={() => setDetailProductId(null)}
        onAdd={addSelection}
        onInquiry={(id) => startInquiry('Grosir', id)}
      />
      <InquiryDialog
        delivery={delivery}
        onDeliveryChange={setDelivery}
        promotionContext={promotionContext}
        products={products}
        settings={publicData?.settings}
        open={inquiryOpen}
        onOpenChange={setInquiryOpen}
        topic={topic}
        onTopicChange={setTopic}
        items={selectedItems}
        onItemsChange={setSelectedItems}
      />
    </div>
  );
}
