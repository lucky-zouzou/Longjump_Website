'use client';

import { useEffect, useState } from 'react';

type Widget = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      size: 'compact' | 'flexible';
      language: 'auto';
      'response-field': boolean;
      callback: (token: string) => void;
      'error-callback': () => boolean;
      'expired-callback': () => void;
      'timeout-callback': () => void;
      retry: 'never';
      'refresh-expired': 'manual';
      'refresh-timeout': 'manual';
    },
  ) => string;
  remove: (id: string) => void;
};
let pending: Promise<Widget> | null = null;
function loadScript() {
  const scope = window as Window & { turnstile?: Widget };
  if (scope.turnstile) return Promise.resolve(scope.turnstile);
  if (pending) return pending;
  pending = new Promise<Widget>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(fail, 12000);
    function fail() {
      window.clearTimeout(timer);
      script.remove();
      pending = null;
      reject(new Error('Turnstile unavailable'));
    }
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timer);
      if (scope.turnstile) resolve(scope.turnstile);
      else fail();
    };
    document.head.appendChild(script);
  });
  return pending;
}

// A callback ref also covers delayed dialog portals and close / reopen.
// The public key comes from this request's HTML, never the JS bundle.
export function useFormGuard(action: 'inquiry' | 'community', active: boolean) {
  const [mount, setMount] = useState<HTMLDivElement | null>(null);
  const [token, setToken] = useState('');
  const [failed, setFailed] = useState(false);
  const [generation, setGeneration] = useState(0);
  const key =
    typeof document === 'undefined'
      ? ''
      : document.querySelector<HTMLMetaElement>(
          'meta[name="lj-turnstile-sitekey"]',
        )?.content || '';

  const renew = () => {
    if (!key) return;
    setFailed(false);
    setToken('');
    setGeneration((n) => n + 1);
  };
  useEffect(() => {
    if (!active || !key || !mount) return;
    let alive = true;
    let cleanup: (() => void) | undefined;
    let retryTimer: number | undefined;
    const fail = () => {
      if (alive) {
        window.clearTimeout(retryTimer);
        setToken('');
        setFailed(true);
      }
      return true;
    };
    loadScript()
      .then((widget) => {
        if (!alive) return;
        // Keep a slow challenge usable, but offer a retry if the iframe stalls.
        retryTimer = window.setTimeout(() => {
          if (alive) setFailed(true);
        }, 25000);
        const id = widget.render(mount, {
          sitekey: key,
          action,
          language: 'auto',
          'response-field': false,
          size: mount.clientWidth < 305 ? 'compact' : 'flexible',
          retry: 'never',
          'refresh-expired': 'manual',
          'refresh-timeout': 'manual',
          callback: (next) => {
            if (!alive) return;
            window.clearTimeout(retryTimer);
            setFailed(false);
            setToken(next);
          },
          'expired-callback': fail,
          'timeout-callback': fail,
          'error-callback': fail,
        });
        cleanup = () => widget.remove(id);
      })
      .catch(fail);
    return () => {
      alive = false;
      window.clearTimeout(retryTimer);
      cleanup?.();
      setToken('');
      setFailed(false);
    };
  }, [active, key, mount, action, generation]);

  return {
    ready: !key || (active && !!token),
    token: token || undefined,
    renew,
    field: (
      <div
        data-clarity-mask="true"
        style={{ display: active && key ? 'block' : 'none', minWidth: 0 }}
        suppressHydrationWarning
      >
        <div ref={setMount} />
        {active && key && !token && (
          <output style={{ fontSize: 13, lineHeight: 1.5 }}>
            {failed ? (
              <>
                Verifikasi terhenti.{' '}
                <button
                  type="button"
                  onClick={renew}
                  style={{ textDecoration: 'underline' }}
                >
                  Coba lagi
                </button>
              </>
            ) : (
              'Menunggu verifikasi…'
            )}
          </output>
        )}
      </div>
    ),
  };
}
