'use client';

import { ArrowRight, ArrowUpRight, Bookmark, Check } from 'lucide-react';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  products as initialProducts,
  siteConfig,
  type Product,
} from '@/lib/site-content';
import { productPresentation } from '@/lib/product-presentation';
import { absoluteUrl } from '@/lib/seo';
import { responsiveImage, detailImageSizes } from '@/lib/images';
import './product-details.css';

// Keep the exact photo the buyer tapped visible while the larger file loads.
// Bundled WebP variants have a separate original. CMS photos have just one URL.
function DetailPhoto({
  src,
  alt,
  preview,
}: {
  src: string;
  alt: string;
  preview?: string;
}) {
  const [thumbnail, setThumbnail] = useState(preview);
  const [source, setSource] = useState<'optimized' | 'original' | 'failed'>(
    'optimized',
  );
  const image = responsiveImage(src, detailImageSizes);
  return (
    <div className="product-detail-image">
      {thumbnail && (
        // oxlint-disable-next-line next/no-img-element
        <img
          src={thumbnail}
          alt={alt}
          onError={() => setThumbnail(undefined)}
        />
      )}
      {source !== 'failed' ? (
        // oxlint-disable-next-line next/no-img-element
        <img
          key={source}
          {...(source === 'optimized' ? image : { src })}
          alt={thumbnail ? '' : alt}
          fetchPriority="high"
          decoding="sync"
          onLoad={() => setThumbnail(undefined)}
          onError={() =>
            setSource(
              source === 'optimized' && image.src !== src
                ? 'original'
                : 'failed',
            )
          }
        />
      ) : (
        !thumbnail && (
          <button
            type="button"
            className="text-link"
            onClick={() => setSource('optimized')}
          >
            Foto tidak dapat dimuat. Coba lagi
          </button>
        )
      )}
    </div>
  );
}

export function ProductDetails({
  productId,
  preview,
  selected,
  onClose,
  onAdd,
  onInquiry,
  products = initialProducts,
}: {
  products?: Product[];
  productId: string | null;
  preview?: string;
  selected: boolean;
  onClose: () => void;
  onAdd: (id: string) => void;
  onInquiry: (id: string) => void;
}) {
  const product = products.find((item) => item.id === productId);
  const details = product && productPresentation(product);
  // Keep catalog links on the current storefront, including local previews.
  // Owner-provided references to other sites retain their original destination.
  const path = product ? `/products/${encodeURIComponent(product.id)}` : '';
  const internal =
    product &&
    (product.sourceUrl === absoluteUrl(path) || product.sourceUrl === path);
  return (
    <Dialog
      open={!!product}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={`product-dialog ${product?.image ? '' : 'product-dialog-reference'}`}
      >
        {product && details && (
          <>
            {product.image && (
              <DetailPhoto
                key={product.image}
                src={product.image}
                alt={product.name}
                preview={preview}
              />
            )}
            <div className="product-detail-copy">
              <p className="eyebrow">
                {details.category} · Ref. {details.code}
              </p>
              <DialogTitle className="product-detail-title">
                {details.name}
              </DialogTitle>
              <p className="product-detail-price">Harga grosir mulai 1 pcs</p>
              <DialogDescription className="product-detail-description">
                {details.tip ||
                  'Coba satu untuk etalase toko Anda atau tanyakan stok warna, ukuran, dan ongkir untuk pesanan ulang.'}
              </DialogDescription>
              <button
                className="button button-primary product-detail-quote"
                onClick={() => onInquiry(product.id)}
                aria-label={`Minta harga & cek stok ${product.name}`}
                aria-haspopup="dialog"
              >
                Minta harga & cek stok{' '}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <p className="product-detail-hint">
                Langsung dari pabrik di {siteConfig.factoryLocation}. Cek stok
                dan ongkir tanpa pembayaran.
              </p>
              <button
                className="button button-outline"
                onClick={() => onAdd(product.id)}
                disabled={selected}
              >
                {selected ? (
                  <Check size={17} aria-hidden="true" />
                ) : (
                  <Bookmark size={17} aria-hidden="true" />
                )}{' '}
                {selected
                  ? 'Sudah tersimpan di daftar'
                  : 'Simpan ke daftar penawaran'}
              </button>
              {details.description && (
                <p className="product-detail-note">{details.description}</p>
              )}
              <a
                className="text-link"
                href={internal ? path : product.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                {internal ? 'Lihat halaman produk' : 'Lihat referensi produk'}{' '}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
