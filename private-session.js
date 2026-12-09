import { el } from './ui.js';

export const privateMode = document.documentElement.dataset.private === 'true';
const pendingKey = 'cyfrowy-kombajn:lock-pending:v1';
const signalKey = 'cyfrowy-kombajn:lock-signal:v1';
const channel = privateMode && typeof BroadcastChannel === 'function' ? new BroadcastChannel('kombajn-session') : null;
let initialized = false;
let checking;
let locking = false;
let invalidated = false;

function pending() {
  try { return localStorage.getItem(pendingKey) !== null; } catch { return false; }
}
function curtain(message = 'Sprawdzanie sesji…') {
  document.documentElement.dataset.session = 'checking';
  const overlay = document.querySelector('#private-curtain');
  if (overlay) overlay.replaceChildren(el('p', { role: 'status' }, message));
}
function reveal() {
  document.documentElement.dataset.session = 'ready';
}
async function purgeCaches() {
  try {
    if ('caches' in window) {
      await Promise.all((await caches.keys()).filter(key => key.startsWith('cyfrowy-kombajn-')).map(key => caches.delete(key)));
    }
  } catch {}
}
function notifyLock() {
  // The flag remains until the server has actually cleared the HttpOnly cookie.
  try {
    const signal = crypto.randomUUID();
    localStorage.setItem(pendingKey, signal);
    localStorage.setItem(signalKey, signal);
  } catch {}
  channel?.postMessage('locked');
}
async function clearServerSession() {
  const response = await fetch('/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new Error('Nie udało się zakończyć sesji.');
  try { localStorage.removeItem(pendingKey); } catch {}
}
function offlineMessage() {
  curtain('Kombajn jest zablokowany. Połącz się z internetem, aby sprawdzić sesję.');
}

export async function lockApp(broadcast = true) {
  if (!privateMode || locking) return;
  locking = true;
  invalidated = true;
  curtain('Blokowanie aplikacji…');
  for (const node of document.querySelectorAll('#head,#tresc,#footer')) node.replaceChildren();
  if (broadcast) notifyLock();
  await purgeCaches();
  try { await clearServerSession(); location.replace('/'); }
  catch { offlineMessage(); }
  finally { locking = false; }
}

async function verify() {
  if (locking || invalidated) return false;
  if (checking) return checking;
  checking = (async () => {
    try {
      if (pending()) { await lockApp(false); return false; }
      const response = await fetch('/session', { credentials: 'same-origin', cache: 'no-store' });
      if (invalidated || !navigator.onLine) return false;
      if (response.status === 401) {
        invalidated = true;
        curtain('Sesja wygasła.');
        location.replace('/');
        return false;
      }
      if (!response.ok) throw new Error('Brak potwierdzenia sesji.');
      reveal();
      return true;
    } catch { if (!invalidated) offlineMessage(); return false; }
  })();
  try { return await checking; } finally { checking = undefined; }
}

export async function startPrivateSession() {
  if (!privateMode) return true;
  curtain();
  await purgeCaches();
  channel?.addEventListener('message', event => { if (event.data === 'locked') lockApp(false); });
  window.addEventListener('storage', event => { if (event.key === signalKey && event.newValue) lockApp(false); });
  window.addEventListener('pagehide', () => curtain());
  window.addEventListener('pageshow', event => {
    if (event.persisted) { curtain(); verify(); }
  });
  window.addEventListener('offline', offlineMessage);
  window.addEventListener('online', () => {
    if (invalidated || pending()) {
      if (pending()) lockApp(false);
      else location.replace('/');
    } else if (!initialized) location.reload();
    else { curtain(); verify(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) curtain();
    else if (!invalidated) { curtain(); verify(); }
  });
  setInterval(() => { if (!document.hidden && !invalidated) verify(); }, 30_000);
  initialized = await verify();
  return initialized;
}
