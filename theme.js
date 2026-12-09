import { button, el } from './ui.js';

export const themeKey = 'cyfrowy-kombajn:theme:v1';
export const themeModes = [
  ['light', 'Jasny', 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z'],
  ['dark', 'Ciemny', 'M20.5 15A8.6 8.6 0 0 1 9 3.5 8.6 8.6 0 1 0 20.5 15Z'],
  ['system', 'Systemowy', 'M3 4h18v13H3zM8 21h8m-4-4v4']
];
export const validTheme = mode => themeModes.some(([name]) => name === mode);

export function currentTheme(fallback = 'system') {
  try {
    const saved = localStorage.getItem(themeKey);
    if (validTheme(saved)) return saved;
  } catch {}
  return validTheme(fallback) ? fallback : 'system';
}

export function applyTheme(mode, persist = true) {
  document.documentElement.dataset.theme = mode;
  if (persist) {
    try { localStorage.setItem(themeKey, mode); } catch {}
  }
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#14221d' : '#153a31');
  for (const control of document.querySelectorAll('[data-theme-choice]')) {
    control.setAttribute('aria-pressed', String(control.dataset.themeChoice === mode));
  }
  const select = document.querySelector('select[aria-label="Motyw"]');
  if (select) select.value = mode;
}

export function themeControls(mode, select) {
  return el('div', { class: 'theme-switch', role: 'group', 'aria-label': 'Motyw kolorystyczny' },
    themeModes.map(([value, label, path]) => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      for (const [key, attr] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) {
        svg.setAttribute(key, attr);
      }
      const shape = document.createElementNS(svg.namespaceURI, 'path');
      shape.setAttribute('d', path);
      svg.append(shape);
      return button(svg, () => select(value), 'theme-option', {
        'data-theme-choice': value, 'aria-label': 'Motyw ' + label.toLowerCase(), title: label, 'aria-pressed': String(mode === value)
      });
    }));
}
