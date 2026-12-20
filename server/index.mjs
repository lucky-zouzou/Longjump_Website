import { turnstileConfig } from './turnstile.mjs';
import http from 'node:http';
import {syncConfig,scheduleInquirySync} from './admin-inquiry-sync.mjs';
import { Readable } from 'node:stream';
import { resolve } from 'node:path';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { env } from './env.mjs';
import {
  accountSchema,
  verifyPassword,
  hashToken,
  setAccount,
} from './accounts.mjs';
import {
  initializeOperations,
  handleOperations,
  member,
} from './operations.mjs';
import {
  importServerEntryModule,
  tryServeStatic,
  sendWebResponse,
} from 'vinext/server/prod-server';

if (turnstileConfig().mode === 'invalid')
  throw Error('Turnstile requires a matching site key and secret. Test keys are not accepted.');
const adminSyncConfig=syncConfig();
const origin = new URL(process.env.LOONGJUMP_ORIGIN || 'http://localhost:3000');
if (
  origin.protocol !== 'https:' &&
  !(
    process.env.LOONGJUMP_ALLOW_HTTP === '1' &&
    ['localhost', '127.0.0.1'].includes(origin.hostname)
  )
)
  throw Error(
    'Set LOONGJUMP_ORIGIN to the public HTTPS origin; local testing requires LOONGJUMP_ALLOW_HTTP=1',
  );

// Bootstrap the first sales account from the password file secret when the
// accounts table is empty; afterwards accounts are managed via server/cli.mjs.
const db = env.DB.sqlite;
accountSchema(db);
if (
  !db.prepare('SELECT 1 FROM local_accounts LIMIT 1').get() &&
  process.env.LOONGJUMP_ADMIN_PASSWORD_FILE
) {
  setAccount(db, {
    id: process.env.LOONGJUMP_ADMIN_ID || 'website-admin',
    email: process.env.LOONGJUMP_ADMIN_EMAIL,
    name: process.env.LOONGJUMP_ADMIN_NAME || 'Sales Admin',
    password: readFileSync(
      process.env.LOONGJUMP_ADMIN_PASSWORD_FILE,
      'utf8',
    ).trim(),
  });
}
if (!db.prepare('SELECT 1 FROM local_accounts LIMIT 1').get())
  throw Error(
    'Create a sales account with server/cli.mjs account:add before starting',
  );
initializeOperations(db);
const mediaDir = resolve(process.env.LOONGJUMP_DATA_DIR || './data', 'media');

const built = await importServerEntryModule(
    resolve('dist-node/server/index.js'),
  ),
  handler = built.default;
const cookie = (name, value, maxAge = 0) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${origin.protocol === 'https:' ? '; Secure' : ''}`;
const cookies = (req) =>
  Object.fromEntries(
    String(req.headers.cookie || '')
      .split(';')
      .map((p) => p.trim().split('='))
      .filter((p) => p.length === 2),
  );

const loginPage = (token, returnTo, message = '') =>
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title data-i18n="LOONG JUMP · 运营工作台">LOONG JUMP · 运营工作台</title><script type="module" src="/manage/login.js"></script><style>body{font-family:system-ui,sans-serif;background:#FFFEF9;color:#124734;margin:0;display:grid;place-items:center;min-height:100vh}form{background:#fff;padding:40px;border-radius:14px;max-width:380px;width:82%;border:1px solid #EAF2DF;box-shadow:0 10px 40px rgba(18,71,52,.10)}h1{margin:0 0 6px;font-size:22px;letter-spacing:.04em}small{color:#18543D;display:block;margin-bottom:18px}input,button{box-sizing:border-box;width:100%;padding:12px;margin:8px 0 16px;border:1px solid #d8e2d0;border-radius:7px;font-size:15px}input:focus{outline:2px solid #124734;outline-offset:1px}button{background:#124734;color:#FFFEF9;border:0;font-weight:600;cursor:pointer}button:hover{background:#18543D}p{line-height:1.5;color:#52666f;font-size:14px}.error{color:#9b2c2c;font-weight:600}.language-control{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px;font-size:14px}.language-control select{padding:8px;border:1px solid #d8e2d0;border-radius:7px;background:white;color:#124734;max-width:65%}</style><form method="post" action="/signin-with-chatgpt"><label class="language-control"><span data-i18n="界面语言">界面语言</span><select data-language-switch data-i18n-aria-label="界面语言" aria-label="界面语言"><option value="zh-CN">中文</option><option value="id">Bahasa Indonesia</option></select></label><h1><img src="/images/brand-logo-20261027.png" alt="LOONG JUMP" width="197" height="90"></h1><small data-i18n="销售团队工作台">销售团队工作台</small>${message ? `<p class="error" data-i18n-error>${message}</p>` : ''}<input type="hidden" name="csrf" value="${token}"><input type="hidden" name="return_to" value="${returnTo}"><label><span data-i18n="登录邮箱">登录邮箱</span><input type="email" name="email" autocomplete="username" required></label><label><span data-i18n="密码">密码</span><input type="password" name="password" autocomplete="current-password" required></label><button data-i18n="登录">登录</button><p data-i18n="仅限管理员使用。如需账号，请联系网站所有者。">仅限管理员使用。如需账号，请联系网站所有者。</p></form></html>`;

function sendLoginPage(res, status, csrf, returnTo, message = '') {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy':
      "default-src 'none'; script-src 'self'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
    'set-cookie': cookie('lj_login', csrf, 900),
  });
  res.end(
    loginPage(
      csrf,
      safeReturnTo(returnTo || '/manage/')
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;'),
      message,
    ),
  );
}

// Mirrors app/chatgpt-auth.ts safeRelativeReturnPath so a login redirect never
// leaves the site or loops back into the auth paths.
function safeReturnTo(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//'))
    return '/sales';
  let url;
  try {
    url = new URL(value, origin);
  } catch {
    return '/sales';
  }
  if (url.origin !== origin.origin) return '/sales';
  if (
    ['/signin-with-chatgpt', '/signout-with-chatgpt', '/callback'].includes(
      url.pathname,
    )
  )
    return '/sales';
  return `${url.pathname}${url.search}${url.hash}`;
}

const isSalesPath = (pathname) =>
  pathname === '/sales' ||
  pathname === '/manage' ||
  pathname === '/manage/' ||
  pathname.startsWith('/api/sales/') ||
  pathname.startsWith('/api/ops/');

async function smallBody(req) {
  const chunks = [];
  let size = 0;
  for await (const b of req) {
    size += b.length;
    if (size > 4096) throw Error('Login request too large');
    chunks.push(b);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString());
}

const server = http.createServer(async (req, res) => {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    if (req.headers.host !== origin.host) {
      res.writeHead(400);
      res.end('Invalid host');
      return;
    }
    const url = new URL(req.url, origin);
    if (!['GET', 'HEAD', 'POST', 'PATCH'].includes(req.method)) {
      res.writeHead(405);
      res.end();
      return;
    }
    if (
      (req.method === 'POST' || req.method === 'PATCH') &&
      req.headers.origin !== origin.origin
    ) {
      res.writeHead(403);
      res.end('Invalid origin');
      return;
    }
    const c = cookies(req);
    if (url.pathname === '/signin-with-chatgpt') {
      const csrf = randomBytes(24).toString('hex');
      let message = '';
      if (req.method === 'POST') {
        const input = await smallBody(req);
        if (!c.lj_login || input.get('csrf') !== c.lj_login) {
          sendLoginPage(
            res,
            403,
            csrf,
            input.get('return_to'),
            'Invalid form token',
          );
          return;
        }
        const email = String(input.get('email') || '')
            .trim()
            .toLowerCase(),
          key = hashToken(email),
          now = Date.now(),
          attempt = db
            .prepare('SELECT * FROM local_login_attempts WHERE key=?')
            .get(key);
        if (
          attempt &&
          now - attempt.window_start < 900000 &&
          attempt.attempts >= 8
        ) {
          sendLoginPage(
            res,
            429,
            csrf,
            input.get('return_to'),
            'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',
          );
          return;
        }
        db.prepare(
          'INSERT INTO local_login_attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window_start<? THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<? THEN excluded.window_start ELSE window_start END',
        ).run(key, now, now - 900000, now - 900000);
        const account = db
          .prepare('SELECT * FROM local_accounts WHERE email=?')
          .get(email);
        // Same scrypt work for unknown email reduces account enumeration by timing.
        const dummy =
          'scrypt:00000000000000000000000000000000:' + '00'.repeat(64);
        if (
          verifyPassword(
            input.get('password') || '',
            account?.password_hash || dummy,
          ) &&
          account &&
          member(db, { id: account.user_id })
        ) {
          const token = randomBytes(32).toString('hex');
          db.prepare('INSERT INTO local_sessions VALUES (?,?,?)').run(
            hashToken(token),
            account.user_id,
            now + 8 * 3600000,
          );
          db.prepare('DELETE FROM local_login_attempts WHERE key=?').run(key);
          res.writeHead(303, {
            location: safeReturnTo(input.get('return_to') || '/manage/'),
            'set-cookie': [
              cookie('lj_session', token, 28800),
              cookie('lj_login', '', 0),
            ],
          });
          res.end();
          return;
        }
        message = 'Email atau kata sandi salah.';
      }
      sendLoginPage(
        res,
        req.method === 'POST' ? 401 : 200,
        csrf,
        url.searchParams.get('return_to'),
        message,
      );
      return;
    }
    const sessionUser = c.lj_session
      ? db
          .prepare(
            'SELECT a.user_id AS id, a.email, a.name FROM local_sessions s JOIN local_accounts a ON a.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',
          )
          .get(hashToken(c.lj_session), Date.now())
      : null;
    const user = member(db, sessionUser);
    if (url.pathname === '/signout-with-chatgpt') {
      if (c.lj_session)
        db.prepare('DELETE FROM local_sessions WHERE token_hash=?').run(
          hashToken(c.lj_session),
        );
      res.writeHead(303, {
        location: '/signin-with-chatgpt',
        'set-cookie': cookie('lj_session', '', 0),
      });
      res.end();
      return;
    }
    const assets = {
      '/manage/app.js': ['admin.js', 'text/javascript'],
      '/manage/i18n.js': ['i18n.js', 'text/javascript'],
      '/manage/translations.js': ['translations.js', 'text/javascript'],
      '/manage/followup-images.js': ['followup-images.js', 'text/javascript'],
      '/manage/drafts.js': ['drafts.js', 'text/javascript'],
      '/manage/request-id.js': ['request-id.js', 'text/javascript'],
      '/manage/login.js': ['login.js', 'text/javascript'],
      '/manage/style.css': ['admin.css', 'text/css'],
      '/manage/sw.js': ['sw.js', 'text/javascript'],
      '/manage/manifest.webmanifest': [
        'manifest.webmanifest',
        'application/manifest+json',
      ],
      '/manage/icon.svg': ['icon.svg', 'image/svg+xml'],
      '/manage/icon-192.png': ['icon-192.png', 'image/png'],
      '/manage/icon-512.png': ['icon-512.png', 'image/png'],
      '/manage/offline.html': ['offline.html', 'text/html'],
    };
    if (assets[url.pathname] && ['GET', 'HEAD'].includes(req.method)) {
      const [file, type] = assets[url.pathname];
      res.setHeader('Content-Type', type);
      res.setHeader('X-Robots-Tag', 'noindex');
      res.end(
        req.method === 'HEAD'
          ? undefined
          : readFileSync(resolve('server/admin', file)),
      );
      return;
    }
    if (
      /^\/media\/[a-f0-9-]{36}\.(jpg|png|webp|mp4|vtt)$/.test(url.pathname) &&
      ['GET', 'HEAD'].includes(req.method)
    ) {
      const file = resolve(mediaDir, url.pathname.split('/').at(-1));
      if (!existsSync(file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const size = statSync(file).size,
        ext = file.split('.').at(-1);
      res.setHeader(
        'Content-Type',
        {
          jpg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          mp4: 'video/mp4',
          vtt: 'text/vtt; charset=utf-8',
        }[ext],
      );
      res.setHeader('Content-Security-Policy', "default-src 'none'");
      res.setHeader('Accept-Ranges', 'bytes');
      const range = req.headers.range;
      let start = 0,
        end = size - 1;
      if (range) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(range);
        if (
          !match ||
          Number(match[1]) >= size ||
          (match[2] && Number(match[2]) < Number(match[1]))
        ) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}` });
          res.end();
          return;
        }
        start = Number(match[1]);
        end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
        res.statusCode = 206;
        res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
      }
      res.setHeader('Content-Length', end - start + 1);
      if (req.method === 'HEAD') res.end();
      else
        createReadStream(file, { start, end })
          .on('error', () => res.destroy())
          .pipe(res);
      return;
    }
    // Static assets are public; the RSC pages go through the handler below.
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (
        await tryServeStatic(
          req,
          res,
          resolve('dist-node/client'),
          url.pathname,
          true,
        )
      )
        return;
    }
    // Only the sales desk is gated; the storefront stays fully public.
    if (isSalesPath(url.pathname) && !user) {
      if (url.pathname.startsWith('/api/')) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'Akses khusus pengelola.' }));
      } else {
        res.writeHead(303, {
          location: `/signin-with-chatgpt?return_to=${encodeURIComponent(url.pathname)}`,
        });
        res.end();
      }
      return;
    }
    if (
      (url.pathname === '/manage' || url.pathname === '/manage/') &&
      req.method === 'GET'
    ) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; media-src 'self' https:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'",
      );
      res.end(readFileSync(resolve('server/admin/index.html')));
      return;
    }
    if (Number(req.headers['content-length'] || 0) > 22 * 1024 * 1024) {
      res.writeHead(413);
      res.end();
      return;
    }
    const h = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (
        !k.startsWith('oai-') &&
        !k.startsWith('x-local-') &&
        ![
          'host',
          'connection',
          'transfer-encoding',
          'x-forwarded-host',
          'x-forwarded-proto',
        ].includes(k) &&
        v != null
      )
        h.set(k, Array.isArray(v) ? v.join(',') : v);
    h.set('host', origin.host);
    // Only the hosting layer supplies these identities; client-supplied oai-*
    // headers were stripped above so the app can trust them.
    if (user) {
      h.set('oai-authenticated-user-id', user.id);
      h.set('oai-authenticated-user-email', user.email);
      h.set('oai-authenticated-user-full-name', encodeURIComponent(user.name));
      h.set(
        'oai-authenticated-user-full-name-encoding',
        'percent-encoded-utf-8',
      );
    }
    const request = new Request(url, {
      method: req.method,
      headers: h,
      ...(req.method === 'POST' || req.method === 'PATCH'
        ? { body: Readable.toWeb(req), duplex: 'half' }
        : {}),
    });
    const operations = await handleOperations(request, {
      db,
      user,
      mediaDir,
      adminSyncConfig,
      clientKey: hashToken(req.socket.remoteAddress || 'unknown'),
    });
    if (operations) {
      await sendWebResponse(operations, req, res, true);
      return;
    }
    const result =
      typeof handler === 'function'
        ? await handler(request)
        : await handler.fetch(request, env, {
            waitUntil: (p) => p.catch(() => {}),
            passThroughOnException() {},
          });
    await sendWebResponse(result, req, res, true);
  } catch (error) {
    console.error('Request failed:', error.message);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({ error: 'Server sedang sibuk. Coba lagi sebentar.' }),
      );
    } else res.destroy(error);
  }
});
server.requestTimeout = 120000;
server.headersTimeout = 15000;
const maintenance = setInterval(() => {
  try {
    db.prepare('DELETE FROM ops_visits WHERE created_at<?').run(new Date(Date.now()-180*86400000).toISOString());
    db.prepare('DELETE FROM local_sessions WHERE expires_at<?').run(Date.now());
    db.prepare('DELETE FROM local_login_attempts WHERE window_start<?').run(Date.now()-86400000);
  } catch (error) { console.error('Maintenance failed:',error.message); }
},86400000);
maintenance.unref();
const stopInquirySync=scheduleInquirySync(db,adminSyncConfig);
server.listen(
  Number(process.env.PORT || 3000),
  process.env.HOST || '0.0.0.0',
  () => console.log(`LOONG JUMP ready at ${origin.origin}`),
);
if (process.env.LOONGJUMP_BACKUP_DIR) {
  const { scheduleBackups } = await import('./backup.mjs');
  scheduleBackups(env, process.env.LOONGJUMP_BACKUP_DIR);
}
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      stopInquirySync();
      db.close();
      process.exit(0);
    }),
  );
