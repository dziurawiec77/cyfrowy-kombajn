export function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs ?? {})) {
    if (val === undefined || val === null || val === false) continue;
    if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2), val);
    else node.setAttribute(key, val === true ? '' : String(val));
  }
  node.append(...children.flat(Infinity).filter(x => x !== undefined && x !== null && x !== false));
  return node;
}

export function button(text, fn, className = 'button secondary', attrs = {}) {
  return el('button', { type: 'button', class: className, onclick: fn, ...attrs }, text);
}

export function field(label, attrs = {}) {
  const input = el('input', attrs);
  return [el('label', { class: 'field' }, label, input), input];
}

export function area(label, value = '', rows = 7) {
  const input = el('textarea', { rows, spellcheck: 'false' });
  input.value = value;
  return [el('label', { class: 'field' }, label, input), input];
}

export function choice(label, options) {
  const select = el('select', { 'aria-label': label }, options.map(entry => {
    const [value, title] = Array.isArray(entry) ? entry : [entry, entry];
    return el('option', { value }, title);
  }));
  return [el('label', { class: 'field' }, label, select), select];
}

export function toggle(label, checked = false) {
  const input = el('input', { type: 'checkbox', checked });
  return [el('label', { class: 'check' }, input, label), input];
}

export function download(data, name, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const link = el('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function format(value, digits = 5) {
  return new Intl.NumberFormat('pl-PL', { maximumFractionDigits: digits }).format(value);
}

export function table(headers, rows, caption) {
  return el('div', { class: 'table-scroll', role: 'region', 'aria-label': caption ?? 'Tabela wyników', tabindex: '0' },
    el('table', {}, caption && el('caption', {}, caption),
      el('thead', {}, el('tr', {}, headers.map(h => el('th', { scope: 'col' }, h)))),
      el('tbody', {}, rows.map(row => el('tr', {}, row.map(v => el('td', {}, v ?? '—')))))));
}

export function report(message = '') {
  return el('p', { class: 'notice', role: 'status' }, message);
}

export function panel(root, controls, action, fn) {
  const result = el('div', { class: 'result', 'aria-live': 'polite' });
  const status = report();
  const submit = button(action, async () => {
    submit.disabled = true;
    status.textContent = '';
    result.replaceChildren();
    try {
      const out = await fn(result);
      if (out !== undefined && out !== null) result.append(out);
    } catch (error) {
      status.textContent = error?.message || 'Operacja się nie powiodła.';
    } finally {
      submit.disabled = false;
    }
  }, 'button primary');
  root.append(...controls, el('div', { class: 'actions' }, submit), status, result);
  return result;
}

export function textResult(value, name = 'wynik.txt') {
  const [label, output] = area('Wynik', value);
  output.readOnly = true;
  const feedback = report();
  return el('div', { class: 'stack' }, label, el('div', { class: 'actions' },
    button('Kopiuj wynik', async () => {
      try {
        await navigator.clipboard.writeText(value);
        feedback.textContent = 'Wynik skopiowany.';
      } catch {
        output.select();
        feedback.textContent = 'Zaznaczono wynik. Skopiuj go z menu przeglądarki.';
      }
    }),
    button('Pobierz plik', () => download(value, name))), feedback);
}

export function workerCall(url, payload, timeout = 60_000) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(url, { type: 'module' });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('Przetwarzanie trwało zbyt długo. Spróbuj podzielić dane na mniejsze części.'));
    }, timeout);
    function stop() {
      clearTimeout(timer);
      worker.terminate();
    }
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(new Error(data.error));
      else resolve(data.value);
    };
    worker.onerror = () => {
      stop();
      reject(new Error('Nie udało się uruchomić przetwarzania w tle.'));
    };
    worker.onmessageerror = () => {
      stop();
      reject(new Error('Nie można odczytać wyniku przetwarzania w tle.'));
    };
    try { worker.postMessage(payload); } catch (error) { stop(); reject(error); }
  });
}
