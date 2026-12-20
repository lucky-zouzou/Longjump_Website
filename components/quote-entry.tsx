'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Bookmark, BookmarkCheck } from 'lucide-react';
import {
  InquiryDialog,
  type DeliveryPreference,
} from '@/components/inquiry-dialog';
import { useQuoteSelection } from '@/components/use-quote-selection';
import type {
  PublicData,
  PublicSettings,
} from '@/components/operations-public';
import type { InquiryTopic, Product } from '@/lib/site-content';
import './quote-entry.css';

type Props = {
  products: Product[];
  productId?: string;
  label: string;
  topic?: InquiryTopic;
  className?: string;
  children?: ReactNode;
};

export function QuoteEntry({
  products,
  productId,
  label,
  topic = 'Grosir',
  className = '',
  children,
}: Props) {
  const [items, update] = useQuoteSelection(products);
  const [restock, setRestock] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeTopic, setTopic] = useState(topic);
  const [settings, setSettings] = useState<PublicSettings>();
  const [delivery, setDelivery] = useState<DeliveryPreference>('');
  const selected = items.some((item) => item.productId === productId);

  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/public/content?view=settings', {
      signal: abort.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as PublicData;
        if (!abort.signal.aborted) setSettings(data.settings);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);

  function addProduct() {
    if (productId)
      update((rows) =>
        rows.some((item) => item.productId === productId)
          ? rows
          : [...rows, { productId, quantity: '1' }],
      );
  }

  function inquire(again: boolean) {
    if (topic === 'Grosir') addProduct();
    setTopic(topic);
    setRestock(again);
    setOpen(true);
  }

  return (
    <div className={`quote-entry ${className}`}>
      <div className="quote-options">
        <button
          type="button"
          aria-haspopup="dialog"
          className="button button-primary"
          onClick={() => inquire(false)}
        >
          {label} <ArrowRight size={18} aria-hidden="true" />
        </button>
        {productId && (
          <button
            type="button"
            className="quote-save"
            aria-pressed={selected}
            onClick={() =>
              selected
                ? update((rows) =>
                    rows.filter((item) => item.productId !== productId),
                  )
                : addProduct()
            }
            title={
              selected
                ? 'Hapus dari daftar penawaran'
                : 'Simpan di daftar penawaran'
            }
          >
            {selected ? (
              <BookmarkCheck size={19} aria-hidden="true" />
            ) : (
              <Bookmark size={19} aria-hidden="true" />
            )}
            {selected ? 'Tersimpan' : 'Simpan'}
          </button>
        )}
      </div>
      {children}
      {productId && topic === 'Grosir' && (
        <div className="guide-restock">
          <h2>Ingin pesan lagi?</h2>
          <p>
            Kode <strong>{productId.toUpperCase()}</strong> akan disertakan.
            Cantumkan warna dan jumlah yang Anda butuhkan.
          </p>
          <button
            type="button"
            className="guide-link"
            aria-haspopup="dialog"
            onClick={() => inquire(true)}
          >
            Cek stok untuk pesan ulang{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <InquiryDialog
        stockCheck={restock ? 'restock' : undefined}
        open={open}
        onOpenChange={setOpen}
        topic={activeTopic}
        onTopicChange={setTopic}
        products={products}
        settings={settings}
        items={items}
        onItemsChange={update}
        delivery={delivery}
        onDeliveryChange={setDelivery}
      />
    </div>
  );
}
