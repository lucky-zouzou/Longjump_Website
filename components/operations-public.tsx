'use client';
// CMS media may come from owner-selected HTTPS hosts; serve the validated URL directly.
/* oxlint-disable next/no-img-element */

import Link from 'next/link';
import { MessagesSquare } from 'lucide-react';
import { useEffect, useLayoutEffect, useState, type SubmitEvent } from 'react';
import { usePathname } from 'next/navigation';
import { getWhatsAppUrl, siteConfig } from '@/lib/site-content';
import {
  browserOptOut,
  clarityKey,
  consentKey,
  isStorefront,
  readConsent,
  saveConsent,
  syncClarity,
  trackOutbound,
  visitCampaign,
} from './clarity-events';
import { browserRequestId } from '@/lib/browser-request';

export type PublicSettings = {
  chatStyle: 'bubble' | 'panel' | 'minimal';
  chatTitle: string;
  aiAvailable: boolean;
  formTitle: string;
  formIntro: string;
  extraFields: { id: string; label: string; required: boolean }[];
};
export type PublicContent = {
  id: string;
  kind: string;
  title: string;
  body: string;
  media_url: string;
  link_url: string;
  category: string;
  caption_url?: string;
};
export type PublicData = { content: PublicContent[]; settings: PublicSettings };
export function getAnalyticsSession() {
  try {
    if (browserOptOut() || localStorage.getItem(consentKey) !== 'yes')
      return '';
    const saved = JSON.parse(
      sessionStorage.getItem('lj.analytics.session') || 'null',
    );
    return saved && Date.now() - saved.at < 1800000 ? saved.id : '';
  } catch {
    return '';
  }
}
export function AnalyticsConsent({
  projectId = '',
  maskedAdUrls = false,
}: {
  projectId?: string;
  maskedAdUrls?: boolean;
}) {
  const pathname = usePathname();
  const storefront = isStorefront(pathname);
  const withClarity = !!projectId;
  const [consent, setConsent] = useState<
    ReturnType<typeof readConsent> | 'loading'
  >('loading');
  const [editing, setEditing] = useState(false);

  // Read per-device preferences after hydration. Also catch a withdrawal in
  // another tab and a page restored by the browser's back/forward cache.
  /* oxlint-disable react/react-compiler */
  useLayoutEffect(() => {
    function refresh() {
      const value = readConsent(withClarity);
      setConsent(value);
      syncClarity(projectId, storefront && value === 'both', maskedAdUrls);
      if (value !== 'both' && value !== 'internal') {
        try {
          sessionStorage.removeItem('lj.analytics.session');
        } catch {}
      }
    }
    function storage(event: StorageEvent) {
      if (
        event.key === null ||
        event.key === consentKey ||
        event.key === clarityKey
      )
        refresh();
    }
    refresh();
    window.addEventListener('storage', storage);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('hashchange', refresh);
    window.addEventListener('popstate', refresh);
    return () => {
      window.removeEventListener('storage', storage);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('hashchange', refresh);
      window.removeEventListener('popstate', refresh);
    };
  }, [pathname, withClarity, projectId, storefront, maskedAdUrls]);
  /* oxlint-enable react/react-compiler */
  const collecting =
    storefront && (consent === 'internal' || consent === 'both');
  // Covers server-rendered links and both portal links in the inquiry dialog.
  // Read the destination before a prefilled WhatsApp message is constructed.
  useEffect(() => {
    if (!collecting) return;
    function onClick(event: MouseEvent) {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const link = event.target.closest('a');
      if (link instanceof HTMLAnchorElement)
        trackOutbound(link, siteConfig.whatsappNumber);
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [collecting]);
  useEffect(() => {
    if (!collecting || browserOptOut()) return;
    let session = getAnalyticsSession();
    let id: string;
    try {
      if (!session) session = browserRequestId();
      id = browserRequestId();
      sessionStorage.setItem(
        'lj.analytics.session',
        JSON.stringify({ id: session, at: Date.now() }),
      );
    } catch {
      return;
    }
    let referrer = '';
    try {
      referrer = new URL(document.referrer).origin;
    } catch {}
    const payload = {
      consent: true,
      session,
      id,
      path: pathname,
      referrer,
      campaign: visitCampaign(location.search),
    };
    const send = (engaged = false) =>
      fetch('/api/public/analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, engaged }),
        keepalive: true,
      }).catch(() => {});
    void send();
    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible') void send(true);
    }, 10000);
    return () => clearTimeout(timer);
  }, [collecting, pathname]);

  function choose(value: 'no' | 'internal' | 'all') {
    const saved = saveConsent(
      value === 'all' ? (withClarity ? 'both' : 'internal') : value,
      withClarity,
      value === 'all',
    );
    syncClarity(projectId, saved === 'both', maskedAdUrls);
    if (saved === 'no') {
      try {
        sessionStorage.removeItem('lj.analytics.session');
      } catch {}
    }
    setConsent(saved);
    setEditing(false);
  }
  if (!storefront || consent === 'loading') return null;
  if (consent === 'browser') {
    return (
      <p className="analytics-preference">
        Statistik dinonaktifkan sesuai pengaturan privasi browser Anda.
      </p>
    );
  }
  return consent === null || editing ? (
    <aside className="analytics-consent" aria-label="Pilihan statistik">
      <p>
        Izinkan statistik internal, pengukuran permintaan dan klik melalui
        Google
        {withClarity &&
          ', serta Microsoft Clarity (cookie, peta klik, dan rekaman sesi dengan isian disamarkan)'}
        ?{' '}
        <Link href="/privasi" prefetch={false}>
          Privasi & pengukuran iklan Google
        </Link>
      </p>
      <div>
        <button type="button" onClick={() => choose('no')}>
          Tolak
        </button>
        <button type="button" onClick={() => choose('internal')}>
          Hanya internal
        </button>
        <button type="button" onClick={() => choose('all')}>
          Izinkan semua
        </button>
      </div>
    </aside>
  ) : (
    <button
      className="analytics-preference"
      type="button"
      onClick={() => setEditing(true)}
    >
      Preferensi privasi
    </button>
  );
}
export function PublishedBanner({ content }: { content: PublicContent[] }) {
  const banners = content.filter((c) => c.kind === 'banner');
  return (
    <>
      {banners.map((c) => (
        <aside className="published-banner" key={c.id}>
          {c.media_url && <img src={c.media_url} alt={c.title} />}
          <div>
            <strong>{c.title}</strong>
            <p>{c.body}</p>
            {c.link_url && <a href={c.link_url}>Lihat selengkapnya ↗</a>}
          </div>
        </aside>
      ))}
    </>
  );
}
export function PublishedUpdates({ content }: { content: PublicContent[] }) {
  const rows = content
    .filter((c) => ['news', 'image', 'video'].includes(c.kind))
    .slice(0, 9);
  if (!rows.length) return null;
  return (
    <section className="published-updates" id="berita">
      <p className="eyebrow">LOONG JUMP JOURNAL</p>
      <h2>Kabar dari kami.</h2>
      <div className="published-grid">
        {rows.map((c) => (
          <article key={c.id}>
            {c.media_url &&
              (c.kind === 'video' ? (
                <video
                  src={c.media_url}
                  controls
                  preload="metadata"
                  aria-label={c.title}
                >
                  <track
                    src={c.caption_url || undefined}
                    kind="captions"
                    srcLang="id"
                    label="Bahasa Indonesia"
                    default
                  />
                </video>
              ) : (
                <img src={c.media_url} alt={c.title} loading="lazy" />
              ))}
            <h3>{c.title}</h3>
            <p>{c.body.slice(0, 220)}</p>
            {c.kind === 'news' ? (
              <a href={`/news/${encodeURIComponent(c.id)}`}>Baca cerita ↗</a>
            ) : c.link_url ? (
              <a href={c.link_url}>Lihat selengkapnya ↗</a>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
export function CustomerChat({
  docked = false,
  settings,
  onInquiry,
}: {
  docked?: boolean;
  settings: PublicSettings;
  onInquiry: () => void;
}) {
  const [open, setOpen] = useState(false),
    [question, setQuestion] = useState(''),
    [accepted, setAccepted] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; content: string }[]
  >([]);
  async function ask(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accepted || loading || !question.trim()) return;
    setLoading(true);
    setError('');
    const input = question.trim();
    try {
      const response = await fetch('/api/public/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input,
          history: messages.slice(-6),
          consent: true,
        }),
        signal: AbortSignal.timeout(30000),
      });
      const r = (await response.json()) as { error?: string; answer: string };
      if (!response.ok) throw Error(r.error);
      setMessages((old) => [
        ...old.slice(-18),
        { role: 'user', content: input },
        { role: 'assistant', content: r.answer },
      ]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Coba lagi.');
    } finally {
      setLoading(false);
    }
  }
  return (
    <div
      className={`customer-chat chat-style-${settings.chatStyle}${docked ? ' chat-docked' : ''}`}
    >
      <button
        className="chat-launch"
        aria-expanded={open}
        aria-controls="customer-chat-panel"
        onClick={() => setOpen(!open)}
      >
        {docked && !open && <MessagesSquare size={19} aria-hidden="true" />}
        {open ? '× Tutup' : docked ? 'Chat' : settings.chatTitle}
      </button>
      {open && (
        <section
          data-clarity-mask="true"
          id="customer-chat-panel"
          className="chat-panel"
          aria-label="Layanan pelanggan"
        >
          <h2>{settings.chatTitle}</h2>
          <p>Grosir & OEM · Tim LOONG JUMP</p>
          <div className="chat-channels">
            <a href={getWhatsAppUrl()!} target="_blank" rel="noreferrer">
              WhatsApp ↗
            </a>
            <a href={`mailto:${siteConfig.businessEmail}`}>Email ↗</a>
            <button
              onClick={() => {
                setOpen(false);
                onInquiry();
              }}
            >
              Formulir penawaran ↗
            </button>
          </div>
          {settings.aiAvailable ? (
            <>
              <h3>Asisten AI</h3>
              <p className="chat-disclosure">
                Jawaban AI dapat keliru. Harga, stok, dan waktu produksi
                dikonfirmasi tim manusia.
              </p>
              <div className="chat-messages" aria-live="polite">
                {messages.map((m, i) => (
                  <p className={`chat-message ${m.role}`} key={i}>
                    <strong>{m.role === 'user' ? 'Anda' : 'Asisten AI'}</strong>
                    {m.content}
                  </p>
                ))}
              </div>
              <form onSubmit={ask}>
                <label className="chat-consent">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  Saya setuju pertanyaan dikirim ke OpenAI untuk dijawab. Jangan
                  masukkan data sensitif.
                </label>
                <label>
                  Pertanyaan
                  <textarea
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    maxLength={1500}
                    required
                    rows={2}
                  />
                </label>
                <button disabled={!accepted || loading} type="submit">
                  {loading ? 'Menyiapkan jawaban…' : 'Tanya asisten AI'}
                </button>
                {error && (
                  <p role="alert">
                    {error}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onInquiry();
                      }}
                    >
                      Hubungi tim
                    </button>
                  </p>
                )}
              </form>
            </>
          ) : (
            <p className="chat-disclosure">
              Pilih kanal di atas untuk terhubung dengan tim kami.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
