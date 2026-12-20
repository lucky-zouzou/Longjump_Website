'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type SetStateAction,
} from 'react';
import {
  restoreSelection,
  selectionStorageKey,
  type InquiryItem,
} from '@/lib/inquiry';
import type { Product } from '@/lib/site-content';

function readSelection(products: Product[], fallback: InquiryItem[]) {
  try {
    return restoreSelection(
      localStorage.getItem(selectionStorageKey),
      products,
    );
  } catch {
    return fallback;
  }
}

// Persist only buyer edits. Hydration, history restores and events from other
// tabs must never write an older selection back to the shared storage key.
export function useQuoteSelection(products: Product[]) {
  const [items, setItems] = useState<InquiryItem[]>([]);
  const current = useRef<InquiryItem[] | null>(null);
  const writable = useRef(true);

  useEffect(() => {
    function refresh() {
      if (!writable.current) return;
      current.current = readSelection(products, current.current ?? []);
      setItems(current.current);
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) refresh();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === selectionStorageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener('pageshow', onShow);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pageshow', onShow);
      window.removeEventListener('storage', onStorage);
    };
  }, [products]);

  const update = useCallback(
    (action: SetStateAction<InquiryItem[]>) => {
      const previous = current.current ?? readSelection(products, []);
      const next = typeof action === 'function' ? action(previous) : action;
      current.current = next;
      setItems(next);
      try {
        if (next.length)
          localStorage.setItem(selectionStorageKey, JSON.stringify(next));
        else localStorage.removeItem(selectionStorageKey);
        writable.current = true;
      } catch {
        // Storage can be disabled or full. Keep the in-memory draft usable.
        writable.current = false;
      }
    },
    [products],
  );

  return [items, update] as const;
}
