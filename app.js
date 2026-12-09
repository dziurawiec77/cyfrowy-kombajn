import { categories, tools } from './catalog.js';
import { button, choice, download, el, report } from './ui.js';
import { importData, loadData, saveData } from './store.js';
import { applyTheme, currentTheme, themeControls } from './theme.js';
import { lockApp, privateMode, startPrivateSession } from './private-session.js';

const { value: startup, warning } = loadData();
let state = { ...startup, theme: currentTheme(startup.theme) };
let category = 'all';
let query = '';
let currentPage = '';
let cleanup;
let unlocked = false;
let viewVersion = 0;
let installEvent;
let installButton;
const main = document.querySelector('main');
const head = document.querySelector('header');
const footer = document.querySelector('footer');
const logo = './icon.svg';

const icons = {
  file: 'M6 3h7l5 5v13H6z M13 3v6h6 M9 13h6 M9 17h6',
  image: 'M3 5h18v14H3z M3 16l5-4 4 3 4-5 5 5 M8 9h.01',
  text: 'M4 5h16 M4 10h10 M4 15h16 M4 20h10',
  code: 'm8 6-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16',
  chart: 'M3 3v18h18 M8 16v-4 M13 16V9 M18 16V5',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Z M12 6v6l4 2',
  globe: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Z M2 12h20 M12 2c5 5 5 15 0 20-5-5-5-15 0-20Z',
  star: 'm12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z',
  search: 'M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14Z m5 12 6 6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  check: 'm5 12 5 5L20 7'
};
function icon(name, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: className, 'aria-hidden': 'true', fill: 'none',
    stroke: 'currentColor', 'stroke-width': '1.65', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(k, v);
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}

const safeSave = patch => {
  state = saveData({ ...state, ...patch });
  applyTheme(state.theme);
};
function chooseTheme(theme) {
  try { safeSave({ theme }); }
  catch { state = { ...state, theme }; applyTheme(theme); }
}
applyTheme(state.theme);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(state.theme, false));

function renderHeader() {
  installButton = installEvent ? button('Zainstaluj', installApp, 'button quiet') : null;
  head.replaceChildren(el('div', { class: 'header-inner' },
    el('a', { class: 'brand', href: '#katalog' }, el('img', { src: logo, width: 36, height: 36, alt: '' }), 'Cyfrowy Kombajn'),
    el('nav', { 'aria-label': 'Główna nawigacja' },
      el('a', { href: '#katalog', 'aria-current': currentPage === 'katalog' ? 'page' : null }, 'Narzędzia'),
      el('a', { href: '#ulubione', 'aria-current': currentPage === 'ulubione' ? 'page' : null }, 'Ulubione'),
      el('a', { href: '#ustawienia', 'aria-current': currentPage === 'ustawienia' ? 'page' : null }, 'Ustawienia'),
      installButton),
    el('div', { class: 'header-actions' }, themeControls(state.theme, chooseTheme),
      privateMode && button('Zablokuj', () => lockApp(), 'button quiet lock-app', { 'aria-label': 'Zablokuj aplikację' }))));
}
function renderFooter() {
  footer.replaceChildren(el('div', { class: 'footer-inner' },
    el('span', {}, 'Cyfrowy Kombajn'), el('a', { href: 'https://dziurawiec77.github.io/przybornik/' }, 'Otwórz Przybornik ↗')));
}
function normalize(value) {
  return value.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l');
}
function favoriteControl(tool, rerender) {
  const makeLabel = () => `${state.favorites.includes(tool.id) ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}: ${tool.label}`;
  const status = report();
  const star = button(icon('star'), () => {
    try {
      const current = state.favorites.includes(tool.id);
      safeSave({ favorites: current ? state.favorites.filter(id => id !== tool.id) : [...state.favorites, tool.id] });
      star.setAttribute('aria-pressed', String(!current));
      star.setAttribute('aria-label', makeLabel());
      rerender?.();
    } catch (error) {
      status.textContent = error.message || 'Nie można zapisać ustawienia.';
    }
  }, 'favorite', { 'aria-label': makeLabel(), 'aria-pressed': String(state.favorites.includes(tool.id)) });
  return el('div', { class: 'favorite-wrap' }, star, status);
}
function card(tool, rerender) {
  const group = categories.find(c => c.id === tool.category);
  return el('article', { class: 'tool-card' },
    el('div', { class: 'card-top' }, el('span', { class: `tool-icon ${group.color}` }, icon(group.icon)),
      favoriteControl(tool, rerender)),
    el('h3', {}, el('a', { href: `#narzedzie/${tool.id}` }, tool.label)),
    el('p', {}, tool.description),
    el('a', { class: 'open-tool', href: `#narzedzie/${tool.id}`, 'aria-label': `Otwórz: ${tool.label}` }, 'Otwórz', icon('arrow')));
}
function renderCatalog() {
  const input = el('input', { type: 'search', placeholder: 'Np. PDF, tekst, statystyka…', 'aria-label': 'Szukaj narzędzia' });
  input.value = query;
  const cards = el('div', { class: 'cards' });
  const resultCount = el('p', { class: 'result-count', role: 'status' });
  const title = el('h2', { id: 'tool-list' });
  const tabs = el('div', { class: 'filters', role: 'group', 'aria-label': 'Kategorie narzędzi' });
  const active = categories.filter(group => tools.some(tool => tool.category === group.id));
  const recent = state.recent.map(id => tools.find(tool => tool.id === id)).filter(Boolean);
  function populate() {
    const terms = normalize(query.trim()).split(/\s+/).filter(Boolean);
    const matching = tools.filter(tool => (category === 'all' || tool.category === category) && terms.every(term =>
      normalize(`${tool.label} ${tool.description} ${tool.aliases} ${categories.find(c => c.id === tool.category)?.label}`).includes(term)));
    title.textContent = category === 'all' ? 'Wszystkie narzędzia' : active.find(c => c.id === category)?.label ?? 'Narzędzia';
    resultCount.textContent = `${matching.length} z ${tools.length} narzędzi`;
    for (const filter of tabs.children) filter.setAttribute('aria-pressed', String(filter.dataset.category === category));
    cards.replaceChildren(...matching.map(tool => card(tool)));
    if (!matching.length) cards.append(el('p', { class: 'empty' }, 'Brak wyników. Zmień wyszukiwane hasło lub kategorię.'));
  }
  for (const group of [{ id: 'all', label: 'Wszystkie' }, ...active]) {
    tabs.append(button(group.label, () => { category = group.id; populate(); }, 'chip', { 'data-category': group.id }));
  }
  input.addEventListener('input', () => { query = input.value; populate(); });
  const intro = el('section', { class: 'hero' },
    el('div', { class: 'hero-copy' },
      el('span', { class: 'eyebrow' }, icon('check'), 'Przetwarzanie na urządzeniu'),
      el('h1', {}, 'Cyfrowy', el('br'), 'Kombajn.'),
      el('p', {}, 'Polskie narzędzia w jednej aplikacji. Wybierz kategorię lub wyszukaj narzędzie.'),
      el('div', { class: 'search' }, icon('search'), input)),
    el('img', { class: 'hero-art', src: './kompozycja.svg', alt: '', width: 420, height: 320 }));
  main.replaceChildren(...[intro, warning ? report(warning) : null,
    recent.length ? el('section', { class: 'recent' }, el('h2', {}, 'Ostatnio używane'),
      el('div', { class: 'recent-links' }, recent.slice(0, 5).map(tool => el('a', { class: 'chip', href: `#narzedzie/${tool.id}` }, tool.label)))) : null,
    el('section', { class: 'directory', 'aria-labelledby': 'tool-list' },
      el('div', { class: 'section-head' }, title, resultCount), tabs, cards)].filter(Boolean));
  populate();
}
function renderFavorites() {
  const selected = tools.filter(tool => state.favorites.includes(tool.id));
  const grid = el('div', { class: 'cards' }, selected.map(tool => card(tool, () => {
    renderFavorites();
    main.querySelector('h1').focus();
  })));
  main.replaceChildren(el('section', { class: 'page' }, el('h1', { tabindex: '-1' }, 'Ulubione'),
    selected.length ? grid : el('p', { class: 'empty' }, 'Wybierz gwiazdkę przy narzędziu, aby dodać je do tej listy.')));
}
function preloadOffline(status, control) {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) {
    status.textContent = 'Poczekaj na uruchomienie trybu offline i spróbuj ponownie.';
    return;
  }
  const channel = new MessageChannel();
  control.disabled = true;
  status.textContent = 'Pobieranie zasobów do pracy offline…';
  let lastPercent = -1;
  function end(message) {
    clearTimeout(timer);
    control.disabled = false;
    status.textContent = message;
    channel.port1.close();
  }
  const timer = setTimeout(() => end('Pobieranie trwa dłużej. Po sprawdzeniu połączenia możesz wznowić pobieranie.'), 120_000);
  channel.port1.onmessage = ({ data }) => {
    if (data.done) end('Wszystkie narzędzia są dostępne offline.');
    else if (data.error) end(data.error);
    else {
      const percent = Math.floor(data.progress / data.total * 10) * 10;
      if (percent !== lastPercent) {
        status.textContent = `Pobieranie zasobów: ${percent}%.`;
        lastPercent = percent;
      }
    }
  };
  worker.postMessage({ type: 'preload' }, [channel.port2]);
}
function renderSettings() {
  const [themeLabel, theme] = choice('Motyw', [['system', 'Zgodny z systemem'], ['light', 'Jasny'], ['dark', 'Ciemny']]);
  theme.value = state.theme;
  const status = report();
  theme.addEventListener('change', () => {
    try { safeSave({ theme: theme.value }); }
    catch (error) { theme.value = state.theme; status.textContent = error.message; }
  });
  const file = el('input', { type: 'file', accept: '.json,application/json' });
  const chooser = el('label', { class: 'field' }, 'Kopia danych (.json)', file);
  const importButton = button('Przywróć dane z kopii', async () => {
    try {
      const selected = file.files[0];
      if (!selected || selected.size > 12_000_000) throw new Error('Wybierz plik JSON o rozmiarze do 12 MB.');
      const incoming = importData(await selected.text());
      if (!window.confirm('Przywrócenie kopii zastąpi dane zapisane w tej przeglądarce. Kontynuować?')) return;
      safeSave(incoming);
      theme.value = state.theme;
      status.textContent = 'Dane z kopii zostały przywrócone.';
      file.value = '';
    } catch (error) {
      status.textContent = error instanceof SyntaxError ? 'Plik nie jest poprawnym JSON-em.' : error.message;
    }
  });
  const offlineStatus = report();
  const preload = button('Pobierz wszystkie narzędzia do pracy offline', event => preloadOffline(offlineStatus, event.currentTarget));
  main.replaceChildren(el('section', { class: 'page narrow' }, el('h1', {}, 'Ustawienia'),
    el('div', { class: 'workspace' }, themeLabel, el('h2', {}, 'Kopia danych'),
      el('p', {}, 'Kopia obejmuje ustawienia, ulubione, historię narzędzi, notatkę, zadania i fiszki zapisane w tej przeglądarce.'),
      el('div', { class: 'actions' }, button('Pobierz kopię danych', () =>
        download(JSON.stringify({ format: 'cyfrowy-kombajn', version: 1, data: state }, null, 2), 'cyfrowy-kombajn-dane.json', 'application/json'))),
      chooser, el('div', { class: 'actions' }, importButton), status,
      el('h2', {}, 'Instalacja i praca offline'),
      el('p', {}, privateMode
        ? 'Możesz zainstalować aplikację z menu przeglądarki. Strefa prywatna wymaga połączenia z internetem, aby sprawdzać sesję. Narzędzia przetwarzają pliki lokalnie.'
        : 'Jeśli przeglądarka obsługuje instalację, wybierz „Zainstaluj” w aplikacji lub wybierz instalację w menu przeglądarki. Możesz pobrać wszystkie moduły i lokalne dane z wyprzedzeniem.'),
      !privateMode && 'serviceWorker' in navigator && el('div', { class: 'actions' }, preload), offlineStatus)));
}

async function renderTool(id, version) {
  const tool = tools.find(item => item.id === id);
  if (!tool) {
    main.replaceChildren(el('section', { class: 'page' }, el('h1', {}, 'Nie znaleziono narzędzia'), el('a', { href: '#katalog' }, 'Wróć do katalogu')));
    return;
  }
  const group = categories.find(c => c.id === tool.category);
  const notify = report();
  try { safeSave({ recent: [id, ...state.recent.filter(x => x !== id)].slice(0, 12) }); }
  catch { notify.textContent = 'Historia nie została zapisana w tej przeglądarce.'; }
  const workspace = el('div', { class: 'workspace' }, report('Ładowanie narzędzia…'));
  main.replaceChildren(el('section', { class: 'page tool-page' },
    el('a', { class: 'back', href: '#katalog' }, '← Katalog narzędzi'),
    el('div', { class: 'tool-header' }, el('div', {}, el('p', { class: 'category-label' }, group.label),
      el('h1', {}, tool.label), el('p', {}, tool.description)), favoriteControl(tool)),
    notify, workspace));
  try {
    const { views } = await tool.load();
    if (version !== viewVersion) return;
    workspace.replaceChildren();
    cleanup = views[id](workspace, { data: () => state, save: safeSave });
  } catch {
    if (version === viewVersion) workspace.replaceChildren(report('Nie udało się otworzyć narzędzia. Spróbuj ponownie po odświeżeniu.'));
  }
}
function route({ focus = false } = {}) {
  const hash = location.hash.slice(1);
  if (hash === 'tresc') { main.focus(); return; }
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const version = ++viewVersion;
  currentPage = hash || 'katalog';
  if (hash.startsWith('narzedzie/')) renderTool(hash.split('/')[1], version);
  else if (hash === 'ustawienia') renderSettings();
  else if (hash === 'ulubione') renderFavorites();
  else renderCatalog();
  renderHeader();
  document.title = `${main.querySelector('h1')?.textContent?.replace('CyfrowyKombajn.', 'Cyfrowy Kombajn') ?? 'Narzędzia'} | Cyfrowy Kombajn`;
  if (focus) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
}

async function installApp() {
  if (!installEvent) return;
  const prompt = installEvent;
  installEvent = null;
  await prompt.prompt();
  await prompt.userChoice;
  renderHeader();
}
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installEvent = event; if (unlocked) renderHeader(); });
window.addEventListener('appinstalled', () => { installEvent = null; if (unlocked) renderHeader(); });
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', () => { if (unlocked && (!privateMode || document.documentElement.dataset.session === 'ready')) route({ focus: true }); });
unlocked = await startPrivateSession();
if (unlocked) { renderFooter(); route(); }

if (unlocked && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
    footer.querySelector('.footer-inner').append(el('span', {}, 'Tryb offline jest niedostępny w tej sesji.'));
  });
}
