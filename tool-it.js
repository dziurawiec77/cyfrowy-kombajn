import { area, button, choice, download, el, field, format, panel, table, textResult, workerCall } from './ui.js';
import { buildTree, downloadTime, fromBase64, radix, subnet, toBase64 } from './it-core.js';
import { csvControls } from './csv-view.js';
import { plot } from './chart.js';
import { canvasFile, canvasOf } from './image-core.js';

function qr(root) {
  const [textLabel, text] = area('Treść do zakodowania', '', 4);
  const [levelLabel, level] = choice('Korekcja błędów', [['M', 'Średnia'], ['L', 'Niska'], ['Q', 'Podwyższona'], ['H', 'Wysoka']]);
  panel(root, [el('h2', {}, 'Generowanie'), textLabel, levelLabel], 'Generuj QR', async () => {
    if (!text.value || new TextEncoder().encode(text.value).length > 1200) throw new Error('Wpisz treść o rozmiarze od 1 do 1200 bajtów UTF-8.');
    const { default: qrcode } = await import('./vendor-qrcode.mjs');
    qrcode.stringToBytes = value => Array.from(new TextEncoder().encode(value));
    const code = qrcode(0, level.value);
    try { code.addData(text.value, 'Byte'); code.make(); }
    catch { throw new Error('Treść jest za długa przy wybranej korekcji błędów.'); }
    const size = code.getModuleCount();
    const cell = Math.min(12, Math.floor(768 / (size + 8)));
    const canvas = canvasOf((size + 8) * cell, (size + 8) * cell);
    canvas.className = 'qr-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Wygenerowany kod QR');
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black';
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) if (code.isDark(row, col)) ctx.fillRect((col + 4) * cell, (row + 4) * cell, cell, cell);
    }
    const file = await canvasFile(canvas);
    return el('div', { class: 'stack' }, canvas, el('div', { class: 'actions' }, button('Pobierz kod QR', () => download(file, 'kod-qr.png'))));
  });
  const [fileLabel, file] = field('Zdjęcie kodu (.jpg, .png, .webp)', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  panel(root, [el('h2', {}, 'Odczyt'), fileLabel], 'Odczytaj QR', async () =>
    textResult(await workerCall(new URL('./qr-worker.js', import.meta.url), file.files[0]), 'odczyt-qr.txt'));
}
function uuid(root) {
  const [label, input] = field('Liczba identyfikatorów', { type: 'number', min: 1, max: 250, value: 1 });
  panel(root, [label, el('p', {}, 'Identyfikatory UUID v4 są losowane przez generator kryptograficzny przeglądarki.')], 'Generuj UUID', () => {
    const size = input.valueAsNumber;
    if (!Number.isInteger(size) || size < 1 || size > 250) throw new Error('Wpisz liczbę całkowitą od 1 do 250.');
    if (typeof crypto.randomUUID !== 'function') throw new Error('Otwórz aplikację przez HTTPS, aby korzystać z bezpiecznego losowania.');
    return textResult(Array.from({ length: size }, () => crypto.randomUUID()).join('\n'), 'uuid.txt');
  });
}
function formatJson(text, spacing) {
  try { JSON.parse(text); }
  catch (error) { throw new Error('Błąd składni JSON. ' + error.message); }
  const tokens = text.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\]:,]|[^\s{}\[\]:,"]+/g);
  let output = '';
  let depth = 0;
  let previous = '';
  const row = () => spacing ? '\n' + ' '.repeat(depth * spacing) : '';
  for (const token of tokens) {
    if (token === '}' || token === ']') {
      depth--;
      if (previous !== '{' && previous !== '[') output += row();
    } else if (previous === '{' || previous === '[' || previous === ',') output += row();
    if (token === '{' || token === '[') {
      if (++depth > 100) throw new Error('JSON może mieć maksymalnie 100 poziomów zagnieżdżenia.');
    }
    output += token === ':' && spacing ? ': ' : token;
    previous = token;
    if (output.length > 4_000_000) throw new Error('Sformatowany JSON przekracza 4 mln znaków.');
  }
  return output;
}
function json(root) {
  const [textLabel, text] = area('Edytor JSON', '', 12);
  text.maxLength = 1_000_000;
  const [fileLabel, file] = field('Wczytaj plik JSON', { type: 'file', accept: '.json,application/json' });
  const [spacingLabel, spacing] = choice('Format', [['2', '2 spacje'], ['4', '4 spacje'], ['0', 'Jedna linia']]);
  const feedback = el('p', { role: 'status' });
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    if (!selected) return;
    if (selected.size > 1024 * 1024) { feedback.textContent = 'Wybierz plik JSON do 1 MB.'; return; }
    try { text.value = (await selected.text()).replace(/^\uFEFF/, ''); feedback.textContent = 'Wczytano plik.'; }
    catch { feedback.textContent = 'Nie udało się odczytać pliku.'; }
  });
  panel(root, [fileLabel, feedback, textLabel, spacingLabel], 'Sprawdź i sformatuj', () => {
    const output = formatJson(text.value, Number(spacing.value));
    return el('div', { class: 'stack' }, el('p', {}, 'Poprawny JSON.'),
      button('Przenieś do edytora', () => { text.value = output; text.focus(); }), textResult(output, 'dane.json'));
  });
}
function base64(root) {
  const [label, input] = area('Tekst lub Base64');
  input.maxLength = 1_000_000;
  const [typeLabel, type] = choice('Operacja', [['encode', 'Tekst UTF-8 → Base64'], ['decode', 'Base64 → tekst UTF-8']]);
  panel(root, [label, typeLabel], 'Konwertuj', () => textResult(type.value === 'encode' ? toBase64(input.value) : fromBase64(input.value)));
}
function systemy(root) {
  const [label, input] = field('Liczba całkowita', { maxlength: 4100, placeholder: 'np. FF' });
  const [baseLabel, base] = choice('System wejściowy', [[10, 'Dziesiętny'], [2, 'Binarny'], [16, 'Szesnastkowy'], [8, 'Ósemkowy']]);
  panel(root, [label, baseLabel], 'Przelicz', () => {
    const n = radix(input.value, Number(base.value));
    return table(['System', 'Wynik'], [[2, 'BIN'], [10, 'DEC'], [16, 'HEX'], [8, 'OCT']].map(([base, kind]) => [kind, n.toString(base).toUpperCase()]));
  });
}
function cidr(root) {
  const [label, input] = field('IPv4 z prefiksem CIDR', { placeholder: '192.168.1.10/24', maxlength: 21 });
  panel(root, [label], 'Oblicz podsieć', () => {
    const r = subnet(input.value);
    const note = r.prefix === 31 ? 'Dla /31 oba adresy mogą być używane na łączu punkt–punkt (RFC 3021).' :
      r.prefix === 32 ? 'Prefiks /32 obejmuje jeden adres.' : 'Pula hostów pomija adres sieci i adres rozgłoszeniowy.';
    return el('div', { class: 'stack' }, table(['Miara', 'Wynik'], [
      ['Maska', r.mask], ['Adres sieci / początek', r.start], ['Koniec bloku', r.end], ['Adres rozgłoszeniowy', r.prefix < 31 ? r.end : '—'],
      ['Pierwszy host', r.first], ['Ostatni host', r.last], ['Liczba adresów', format(r.size, 0)], ['Adresy hostów', format(r.hosts, 0)]
    ]), el('p', {}, note));
  });
}
function url(root) {
  const [label, input] = field('Pełny adres URL', { placeholder: 'https://example.org/sciezka?a=1#sekcja', maxlength: 8192 });
  panel(root, [label], 'Przeanalizuj', () => {
    let result;
    try { result = new URL(input.value.trim()); }
    catch { throw new Error('Wpisz pełny URL razem z protokołem.'); }
    const params = [...result.searchParams];
    return el('div', { class: 'stack' }, table(['Część', 'Wartość'], [
      ['Schemat', result.protocol], ['Pochodzenie', result.origin === 'null' ? 'Brak' : result.origin],
      ['Host', result.hostname || '—'], ['Port', result.port || 'Domyślny lub brak'], ['Ścieżka', result.pathname],
      ['Zapytanie', result.search || '—'], ['Fragment', result.hash || '—'],
      ['Dane logowania', result.username || result.password ? 'Adres zawiera dane logowania' : 'Brak']
    ]), params.length && table(['Nazwa parametru', 'Wartość'], params, 'Parametry zapytania'));
  });
}
function pobieranie(root) {
  const [amountLabel, amount] = field('Rozmiar pliku', { inputmode: 'decimal', value: '1' });
  const [unitLabel, unit] = choice('Jednostka rozmiaru', ['GB', 'MB', 'GiB', 'MiB', 'TB', 'B']);
  const [speedLabel, speed] = field('Szybkość', { inputmode: 'decimal', value: '100' });
  const [rateLabel, rate] = choice('Jednostka szybkości', ['Mb/s', 'Gb/s', 'kb/s', 'MB/s', 'MiB/s']);
  const [overheadLabel, overhead] = field('Narzut transmisji (%)', { inputmode: 'decimal', value: '0' });
  panel(root, [el('div', { class: 'split' }, amountLabel, unitLabel, speedLabel, rateLabel), overheadLabel], 'Oblicz czas', () => {
    const seconds = downloadTime(amount.value, unit.value, speed.value, rate.value, overhead.value);
    const clock = seconds >= 1 && seconds < 1e12 ? ` (${format(Math.floor(seconds / 86400), 0)} d, ${Math.floor(seconds / 3600) % 24} godz., ${Math.floor(seconds / 60) % 60} min)` : '';
    return el('div', { class: 'stack' }, el('p', {}, `Szacowany czas: ${format(seconds, 6)} s${clock}.`),
      el('p', {}, 'Szacunek zakłada stałą przepustowość. 1 bajt to 8 bitów. Rozmiary GB i MB są dziesiętne, GiB i MiB binarne.'));
  });
}
function logi(root) {
  const input = csvControls();
  panel(root, [...input.elements, el('p', {}, 'Użyj eksportu CSV HWiNFO lub AIDA64 z wierszem nagłówków. Dane liczbowe bez odczytu są pomijane.')], 'Analizuj log', async () => {
    const { columns, labels, total } = await input.parse('log');
    if (!columns.length) throw new Error('Brak kolumn zawierających wartości liczbowe.');
    const [label, select] = choice('Parametr na wykresie', columns.map((col, i) => [i, col.name]));
    const container = el('div');
    const draw = () => {
      const column = columns[Number(select.value)];
      container.replaceChildren(plot(column.values, labels, column.name));
    };
    select.addEventListener('change', draw);
    draw();
    return el('div', { class: 'stack' }, el('p', {}, `Wiersze pomiarów: ${format(total, 0)}.`),
      table(['Parametr', 'Minimum', 'Maksimum', 'Średnia', 'Pomiary'], columns.map(col =>
        [col.name, format(col.min), format(col.max), format(col.average), format(col.n, 0)])), label, container);
  });
}
function katalogi(root) {
  const [label, input] = area('Ścieżki projektu, każda w osobnym wierszu', 'src/\nsrc/index.js\nassets/\nREADME.md');
  input.maxLength = 80_000;
  panel(root, [label, el('p', {}, 'Rozdziel części ścieżki znakiem „/”. Aby oznaczyć pusty folder, dopisz „/” na końcu.')], 'Utwórz strukturę', () => {
    const result = buildTree(input.value);
    return el('div', { class: 'stack' }, textResult(result.display, 'struktura.txt'),
      el('div', { class: 'actions' }, button('Pobierz ścieżki JSON', () => download(JSON.stringify(result.paths, null, 2), 'sciezki.json', 'application/json'))));
  });
}
export const views = { qr, uuid, json, base64, systemy, cidr, url, pobieranie, logi, katalogi };
