import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { gatePage, gatePolicy } from './gate-template.mjs';

const cookieName = '__Host-kombajn-session';
const throttleName = '__Host-kombajn-attempts';
const windowMs = 10 * 60_000;
const sessionMs = 12 * 60 * 60_000;
const limit = 5;
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm',
  '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8'
};

function same(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
function cookie(req, name) {
  return String(req.headers.cookie ?? '').split(';').map(item => item.trim())
    .find(item => item.startsWith(name + '='))?.slice(name.length + 1) ?? '';
}
function signed(key, payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', key).update(data).digest('base64url');
  return data + '.' + signature;
}
function verify(key, token, kind, now) {
  if (!token || token.length > 1024) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts.every(part => /^[A-Za-z0-9_-]+$/.test(part))) return null;
  const expected = createHmac('sha256', key).update(parts[0]).digest('base64url');
  if (!same(parts[1], expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return payload?.kind === kind && Number.isSafeInteger(payload.exp) && payload.exp > now ? payload : null;
  } catch { return null; }
}
function setCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict${maxAge === undefined ? '' : '; Max-Age=' + maxAge}`;
}
function sameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && !['same-origin', 'none'].includes(site)) return false;
  if (!req.headers.origin) return true;
  // A same-origin form under Referrer-Policy: no-referrer can send Origin: null.
  if (req.headers.origin === 'null' && site === 'same-origin') return true;
  try {
    return new URL(req.headers.origin).host.toLowerCase() === String(req.headers.host).toLowerCase();
  } catch { return false; }
}
function pathFor(req) {
  const url = new URL(req.url, 'http://localhost');
  // Build Output routing forwards the matched path as a query argument.
  const path = url.pathname === '/serve' ? '/' + (url.searchParams.get('__asset') ?? '') : decodeURIComponent(url.pathname);
  if (path === '/') return path;
  if (!/^\/(?:[A-Za-z0-9_-][\w.-]*\/)*[A-Za-z0-9_-][\w.-]*$/.test(path) || path.split('/').some(segment => segment === '..' || segment === '.')) {
    return null;
  }
  return path;
}
async function formData(req) {
  const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim();
  if (contentType !== 'application/x-www-form-urlencoded') return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8')).get('password');
}
function headers(res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
  res.setHeader('Vary', 'Cookie');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
}
function send(res, status, body = '', type = 'text/plain; charset=utf-8') {
  res.statusCode = status;
  res.setHeader('Content-Type', type);
  res.end(body);
}
function gate(res, status, kind) {
  res.setHeader('Content-Security-Policy', gatePolicy);
  return send(res, status, gatePage(kind), mimeTypes['.html']);
}
function redirect(res) {
  res.statusCode = 303;
  res.setHeader('Location', '/');
  res.end();
}
export function createHandler({ env = process.env, now = Date.now, root = fileURLToPath(new URL('./dist/', import.meta.url)) } = {}) {
  // The IP table limits failures in a warm instance. The signed cookie also follows this browser between instances.
  const attempts = new Map();

  function failureState(req, key, time) {
    const addr = String(req.headers['x-vercel-forwarded-for'] ?? req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0].trim().slice(0, 100);
    for (const [ip, item] of attempts) if (item.exp <= time) attempts.delete(ip);
    if (attempts.size >= 10_000) attempts.delete(attempts.keys().next().value);
    const local = attempts.get(addr) ?? { exp: time + windowMs, count: 0 };
    const browser = verify(key, cookie(req, throttleName), 'attempts', time);
    const count = Math.max(local.count, Number.isInteger(browser?.count) ? browser.count : 0);
    return { addr, count, exp: Math.max(local.count ? local.exp : 0, browser?.exp ?? 0, count ? 0 : time + windowMs) };
  }
  return async function handle(req, res) {
    headers(res);
    try {
      const password = env.KOMBAJN_PASSWORD;
      const secret = env.KOMBAJN_SESSION_SECRET;
      if (!password || !secret || secret.length < 32) return gate(res, 503, 'unavailable');
      const key = createHmac('sha256', secret).update('kombajn-session-v1\0' + password).digest();
      const time = now();
      const auth = verify(key, cookie(req, cookieName), 'session', time) !== null;
      const path = pathFor(req);
      if (!path) return send(res, 404, 'Nie znaleziono zasobu.');
      const method = req.method;
      if (path === '/session') return method === 'GET'
        ? send(res, auth ? 204 : 401) : send(res, 405, 'Niedozwolona metoda.');
      if (path === '/logout') {
        if (method !== 'POST') return send(res, 405, 'Niedozwolona metoda.');
        if (!sameOrigin(req)) return send(res, 403, 'Niedozwolone pochodzenie żądania.');
        res.setHeader('Set-Cookie', setCookie(cookieName, '', 0));
        res.setHeader('Clear-Site-Data', '"cache"');
        return send(res, 204);
      }
      if (path === '/login') {
        if (method === 'GET') return auth ? redirect(res) : gate(res, 200);
        if (method !== 'POST') return send(res, 405, 'Niedozwolona metoda.');
        if (!sameOrigin(req)) return send(res, 403, 'Niedozwolone pochodzenie żądania.');
        const state = failureState(req, key, time);
        if (state.count >= limit) {
          res.setHeader('Retry-After', String(Math.max(1, Math.ceil((state.exp - time) / 1000))));
          return gate(res, 429, 'limited');
        }
        const supplied = await formData(req);
        const compare = value => createHmac('sha256', key).update(value).digest();
        if (supplied === null || !same(compare(supplied), compare(password))) {
          const item = { kind: 'attempts', count: state.count + 1, exp: state.exp };
          attempts.set(state.addr, item);
          res.setHeader('Set-Cookie', setCookie(throttleName, signed(key, item), Math.ceil((item.exp - time) / 1000)));
          return gate(res, 401, 'password');
        }
        attempts.delete(state.addr);
        const token = signed(key, { kind: 'session', exp: time + sessionMs, id: randomBytes(16).toString('base64url') });
        res.setHeader('Set-Cookie', [setCookie(cookieName, token), setCookie(throttleName, '', 0)]);
        return redirect(res);
      }
      if (!['GET', 'HEAD'].includes(method)) return send(res, 405, 'Niedozwolona metoda.');
      if (!auth) return path === '/' || path === '/index.html' ? gate(res, 200) : send(res, 401, 'Wymagane odblokowanie aplikacji.');
      const asset = path === '/' ? 'index.html' : path.slice(1);
      try {
        const content = await readFile(join(root, asset));
        const type = mimeTypes[asset.slice(asset.lastIndexOf('.'))] ?? 'application/octet-stream';
        // A private root is the only origin scope for the cache-free service worker.
        if (asset === 'sw.js') res.setHeader('Service-Worker-Allowed', '/');
        return send(res, 200, method === 'HEAD' ? '' : content, type);
      } catch (error) {
        return send(res, error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500, 'Nie można odczytać zasobu.');
      }
    } catch {
      if (!res.headersSent) send(res, 400, 'Nie można obsłużyć żądania.');
      else res.end();
    }
  };
}
export default createHandler();
