import { createHash } from 'node:crypto';

const css = `
:root{color-scheme:light;--bg:#f5f7f0;--surface:#fff;--text:#192b25;--muted:#4a6056;--line:#cdd9ce;--accent:#205a45;--on:#fff;--focus:#25664c;--error:#9d2e23;--shadow:0 16px 44px #263e291d;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
:root[data-theme=dark]{color-scheme:dark;--bg:#14221d;--surface:#1d2e27;--text:#e5f2e9;--muted:#c1d5ca;--line:#465e51;--accent:#c1eaa8;--on:#182b21;--focus:#bdebab;--error:#ffb8ae;--shadow:none}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;--bg:#14221d;--surface:#1d2e27;--text:#e5f2e9;--muted:#c1d5ca;--line:#465e51;--accent:#c1eaa8;--on:#182b21;--focus:#bdebab;--error:#ffb8ae;--shadow:none}}
*{box-sizing:border-box}body{min-height:100vh;margin:0;background:var(--bg);color:var(--text);display:flex;flex-direction:column}h1,h2,p{margin:0}h1{font-size:clamp(1.65rem,7vw,2.2rem);line-height:1.2;letter-spacing:-.045em}header{display:flex;justify-content:flex-end;max-width:1120px;width:min(100% - 2rem,1120px);margin:0 auto;padding:1rem 0}
main{flex:1;display:grid;place-items:center;padding:1rem 1rem 3.5rem}.gate{width:min(100%,27rem);padding:clamp(1.2rem,6vw,2rem);border-radius:20px;background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);display:grid;gap:1.4rem}
.gate-mark{height:54px;width:54px;border-radius:12px;background:#184737;display:grid;place-items:center;color:#d2efa9;margin-bottom:.45rem}.gate-mark svg{height:35px;width:35px}.subtitle{color:var(--muted);margin-top:.5rem}.field{font-weight:650;display:grid;gap:.35rem}form{display:grid;gap:.85rem}input,button{font:inherit}input[type=password],input[type=text]{background:var(--bg);border:1px solid var(--line);border-radius:.6rem;padding:.7rem .75rem;width:100%;min-height:48px;color:var(--text)}.check{display:flex;align-items:center;gap:.5rem;color:var(--muted);min-height:40px}input[type=checkbox]{width:1.15rem;height:1.15rem;accent-color:var(--accent)}button{cursor:pointer}.unlock{border:0;border-radius:.65rem;background:var(--accent);color:var(--on);min-height:48px;font-weight:700;padding:.75rem}.error{color:var(--error);font-weight:650;overflow-wrap:anywhere}.info{color:var(--muted);font-size:.875rem}.theme-switch{display:flex;gap:.15rem;border:1px solid var(--line);padding:.15rem;border-radius:.8rem;background:var(--surface)}.theme-switch button{display:grid;place-items:center;color:var(--muted);background:transparent;border:1px solid transparent;border-radius:.55rem;width:42px;height:42px}.theme-switch button[aria-pressed=true]{color:var(--on);background:var(--accent);border-color:var(--accent)}.theme-switch svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}:focus-visible{outline:3px solid var(--focus);outline-offset:3px}
`;
const js = `
(() => {
  const key='cyfrowy-kombajn:theme:v1';
  const modes=['light','dark','system'];
  const controls=document.querySelectorAll('[data-theme-choice]');
  let mode='system';
  try { const saved=localStorage.getItem(key); if(modes.includes(saved))mode=saved; } catch {}
  const apply=(value,save=false)=>{
    document.documentElement.dataset.theme=value;
    controls.forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.themeChoice===value)));
    if(save) {try{localStorage.setItem(key,value);}catch{}}
  };
  apply(mode);
  controls.forEach(item=>item.addEventListener('click',()=>apply(item.dataset.themeChoice,true)));
  const check=document.querySelector('#show-password'), password=document.querySelector('#password');
  if(check)check.addEventListener('change',()=>{password.type=check.checked?'text':'password';});
})();
`;
const digest = value => createHash('sha256').update(value).digest('base64');
export const gatePolicy = `default-src 'none'; style-src 'sha256-${digest(css)}'; script-src 'sha256-${digest(js)}'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
const themeIcons = [
  ['light', 'jasny', 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z'],
  ['dark', 'ciemny', 'M20.5 15A8.6 8.6 0 0 1 9 3.5 8.6 8.6 0 1 0 20.5 15Z'],
  ['system', 'systemowy', 'M3 4h18v13H3zM8 21h8m-4-4v4']
];
const messages = {
  password: 'Nieprawidłowe hasło.',
  limited: 'Zbyt wiele prób. Spróbuj ponownie za kilka minut.',
  unavailable: 'Strefa prywatna jest chwilowo niedostępna. Spróbuj później.'
};
export function gatePage(kind = '') {
  const buttons = themeIcons.map(([id,label,path])=>`<button type="button" data-theme-choice="${id}" aria-label="Motyw ${label}" title="Motyw ${label}" aria-pressed="${id === 'system'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`).join('');
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Cyfrowy Kombajn</title><style>${css}</style></head><body><header><div class="theme-switch" role="group" aria-label="Motyw kolorystyczny">${buttons}</div></header><main><section class="gate" aria-labelledby="gate-title"><div><div class="gate-mark" aria-hidden="true"><svg viewBox="0 0 40 40" fill="currentColor"><path d="M9 7h7v26H9zM29 7h-8l-7 13 7 13h8l-8-13z"/><circle cx="32" cy="20" r="2.5" fill="#f3b975"/></svg></div><h1 id="gate-title">Cyfrowy Kombajn</h1><p class="subtitle">Prywatna strefa Maxi</p></div>${messages[kind] ? `<p class="error" role="alert">${messages[kind]}</p>` : ''}${kind === 'unavailable' ? '' : '<form method="post" action="/login"><label class="field" for="password">Hasło<input id="password" type="password" name="password" autocomplete="current-password" maxlength="256" required></label><label class="check"><input type="checkbox" id="show-password"> Pokaż hasło</label><button type="submit" class="unlock">Odblokuj Kombajn</button></form>'}<p class="info">Dostęp do prywatnej strefy wymaga hasła i połączenia z internetem.</p></section></main><script>${js}</script></body></html>`;
}
