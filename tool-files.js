import { button, choice, download, el, field, format, panel, report, table, textResult, toggle, workerCall } from './ui.js';

const pdfWork = (operation, payload) => workerCall(new URL('./pdf-worker.js', import.meta.url), { operation, ...payload }, 90_000);
const fileWork = (operation, payload, timeout) => workerCall(new URL('./file-worker.js', import.meta.url), { operation, ...payload }, timeout);
const pdfTypes = '.pdf,application/pdf';
const inactive = 'Formularze, linki i akcje interaktywne nie są kopiowane. Edycja wymaga PDF bez szyfrowania.';
const bytesLabel = n => n >= 1024 ** 2 ? `${format(n / 1024 ** 2, 1)} MB` : n >= 1024 ? `${format(n / 1024, 1)} kB` : `${format(n, 0)} B`;

function pickedFiles(label, accept) {
  const [labelControl, input] = field(label, { type: 'file', accept, multiple: true });
  const organizer = el('ol', { class: 'ordered-files', 'aria-label': 'Kolejność plików' });
  let files = [];
  function move(i, delta) {
    const j = i + delta;
    if (j < 0 || j >= files.length) return;
    [files[i], files[j]] = [files[j], files[i]];
    render();
    organizer.children[j].querySelector('button:not(:disabled)')?.focus();
  }
  function render() {
    organizer.hidden = !files.length;
    organizer.replaceChildren(...files.map((file, i) => el('li', {},
      el('span', {}, `${file.name} · ${bytesLabel(file.size)}`), el('div', { class: 'actions' },
        button('W górę', () => move(i, -1), 'button secondary', { disabled: i === 0, 'aria-label': `${file.name}: przesuń w górę` }),
        button('W dół', () => move(i, 1), 'button secondary', { disabled: i + 1 === files.length, 'aria-label': `${file.name}: przesuń w dół` })))));
  }
  input.addEventListener('change', () => { files = Array.from(input.files); render(); });
  render();
  return { elements: [labelControl, organizer], files: () => files };
}
function simplePdf(result, name) {
  return el('div', { class: 'stack' }, el('p', {}, `Wynik: ${format(result.count, 0)} str. · ${bytesLabel(result.file.size)}`),
    el('div', { class: 'actions' }, button('Pobierz PDF', () => download(result.file, name))));
}
function pdfSource() {
  const [control, input] = field('Plik PDF', { type: 'file', accept: pdfTypes });
  const status = report();
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) { status.textContent = ''; return; }
    status.textContent = 'Sprawdzanie liczby stron…';
    try {
      const count = await pdfWork('count', { file });
      if (input.files[0] === file) status.textContent = `Liczba stron: ${format(count, 0)}.`;
    } catch (error) {
      if (input.files[0] === file) status.textContent = error.message;
    }
  });
  return { elements: [control, status], file: () => input.files[0] };
}
function downloads(files, zipName) {
  const feedback = report();
  const zipButton = button('Pobierz wszystkie jako ZIP', async () => {
    zipButton.disabled = true;
    feedback.textContent = 'Tworzenie ZIP…';
    try {
      download(await fileWork('zip', { entries: files }), zipName);
      feedback.textContent = 'Przygotowano archiwum ZIP.';
    } catch (error) { feedback.textContent = error.message; }
    finally { zipButton.disabled = false; }
  });
  return el('div', { class: 'stack' }, el('div', { class: 'actions' }, zipButton), feedback, table(['Plik', 'Rozmiar', 'Pobranie'],
    files.map(({ name, file, width, height }) => [
      width ? `${name} (${width} × ${height} px)` : name, bytesLabel(file.size),
      button(`Pobierz ${name}`, () => download(file, name))
    ])));
}
function laczpdf(root) {
  const list = pickedFiles('Pliki PDF do połączenia', pdfTypes);
  panel(root, [...list.elements, el('p', {}, 'Ustal kolejność plików na liście. ' + inactive)], 'Połącz PDF', async () =>
    simplePdf(await pdfWork('merge', { files: list.files() }), 'polaczony.pdf'));
}
function dzielpdf(root) {
  const source = pdfSource();
  const [label, pages] = field('Strony lub zakresy', { placeholder: 'np. 1–3, 5, 8–6', maxlength: 10000 });
  const [modeLabel, mode] = choice('Wynik', [['single', 'Jeden PDF z wybranymi stronami'], ['each', 'Każda wybrana strona jako oddzielny PDF']]);
  panel(root, [...source.elements, label, modeLabel, el('p', {}, 'Puste pole wybiera wszystkie strony. ' + inactive)], 'Wyodrębnij strony', async () => {
    const result = await pdfWork('split', { file: source.file(), range: pages.value, individual: mode.value === 'each' });
    return result.files ? downloads(result.files, 'strony-pdf.zip') : simplePdf(result, 'wybrane-strony.pdf');
  });
}
function obrocpdf(root) {
  const source = pdfSource();
  const [orderLabel, order] = field('Nowa kolejność wszystkich stron', { placeholder: 'np. 3, 1, 2 lub 8–1', maxlength: 10000 });
  const [rotateLabel, selection] = field('Numery oryginalnych stron do obrotu', { placeholder: 'Puste pole oznacza wszystkie', maxlength: 10000 });
  const [angleLabel, angle] = choice('Obrót zgodnie z ruchem wskazówek zegara', [[0, 'Bez obrotu'], [90, '90°'], [180, '180°'], [270, '270°']]);
  panel(root, [...source.elements, orderLabel, rotateLabel, angleLabel,
    el('p', {}, 'Pusta kolejność zachowuje ułożenie oryginału. Kolejność wpisana ręcznie musi obejmować wszystkie strony. ' + inactive)], 'Zapisz ułożenie i obrót', async () =>
    simplePdf(await pdfWork('rotate', { file: source.file(), order: order.value, selection: selection.value, angle: Number(angle.value) }), 'uporzadkowany.pdf'));
}
function fotopdf(root) {
  const list = pickedFiles('Zdjęcia do PDF', 'image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp');
  const [label, paper] = choice('Rozmiar strony', [['auto', 'A4 z wyborem orientacji wg zdjęcia'], ['portrait', 'A4 pionowo'], ['landscape', 'A4 poziomo'],
    ['native', 'Proporcje zdjęcia (96 dpi)']]);
  panel(root, [...list.elements, label, el('p', {}, 'Każde zdjęcie zajmuje jedną stronę. Przezroczystość staje się biała, a bardzo duże zdjęcia są zmniejszane.')], 'Utwórz PDF ze zdjęć', async () =>
    simplePdf(await pdfWork('photoPdf', { files: list.files(), paper: paper.value }), 'zdjecia.pdf'));
}
function pdfobrazy(root) {
  const [inputLabel, input] = field('Plik PDF', { type: 'file', accept: pdfTypes });
  const [pagesLabel, pages] = field('Strony lub zakresy', { maxlength: 10000, placeholder: 'np. 2–5, 7' });
  const [dpiLabel, dpi] = field('Rozdzielczość (dpi)', { type: 'number', min: 36, max: 300, value: 144 });
  const [kindLabel, kind] = choice('Format', [['png', 'PNG'], ['jpg', 'JPG']]);
  const [passLabel, pass] = field('Hasło PDF (jeśli wymagane)', { type: 'password', autocomplete: 'off', maxlength: 1000 });
  const active = { task: null, disposed: false };
  panel(root, [inputLabel, pagesLabel, el('div', { class: 'split' }, dpiLabel, kindLabel, passLabel),
    el('p', {}, 'Puste pole wybiera wszystkie strony, o ile mieszczą się w limicie 20 stron. Wyższe DPI powiększa obrazy i zużycie pamięci.')], 'Konwertuj strony na obrazy', async () => {
    const { renderPdf } = await import('./pdf-render.js');
    const output = await renderPdf({ file: input.files[0], pages: pages.value, dpi: dpi.valueAsNumber, kind: kind.value, password: pass.value }, active);
    if (!active.disposed) return downloads(output, 'strony-pdf-jako-obrazy.zip');
  });
  return () => { active.disposed = true; active.task?.destroy().catch(() => {}); };
}
function zip(root) {
  const [createLabel, create] = field('Pliki do archiwum', { type: 'file', multiple: true });
  const [compressionLabel, compression] = toggle('Kompresuj pliki do 10 MB', true);
  panel(root, [el('h2', {}, 'Utwórz ZIP'), createLabel, compressionLabel], 'Utwórz archiwum ZIP', async () => {
    const entries = Array.from(create.files, file => ({ file, name: file.name }));
    const archive = await fileWork('zip', { entries, compress: compression.checked }, 120_000);
    return el('div', { class: 'actions' }, button('Pobierz archiwum ZIP', () => download(archive, 'archiwum.zip')));
  });
  const [readLabel, read] = field('Archiwum do rozpakowania', { type: 'file', accept: '.zip,application/zip' });
  panel(root, [el('h2', {}, 'Rozpakuj ZIP'), readLabel,
    el('p', {}, 'Sprawdź listę wpisów i pobierz wybrane pliki. W przeglądarkach z dostępem do katalogów użyj rozpakowania zbiorczego.')], 'Pokaż zawartość ZIP', async () => {
    const archive = read.files[0];
    const entries = await fileWork('inspect', { file: archive });
    if (!entries.length) return el('p', {}, 'Archiwum jest puste.');
    const feedback = report();
    const extractOne = async (item, control) => {
      control.disabled = true;
      feedback.textContent = 'Sprawdzanie sumy kontrolnej i rozpakowywanie…';
      try {
        const file = await fileWork('extract', { file: archive, name: item.name });
        download(file, item.name.split('/').at(-1));
        feedback.textContent = `Rozpakowano: ${item.name}.`;
      } catch (error) { feedback.textContent = error.message; }
      finally { control.disabled = false; }
    };
    const extractAll = typeof window.showDirectoryPicker === 'function' && button('Rozpakuj do katalogu', async event => {
      const control = event.currentTarget;
      control.disabled = true;
      try {
        const destination = await window.showDirectoryPicker({ mode: 'readwrite' });
        const folder = `kombajn-zip-${crypto.randomUUID().slice(0, 12)}`;
        const base = await destination.getDirectoryHandle(folder, { create: true });
        let saved = 0;
        for (const item of entries) {
          const parts = item.name.replace(/\/$/, '').split('/');
          const basename = item.directory ? null : parts.pop();
          let current = base;
          const file = basename === null ? null : await fileWork('extract', { file: archive, name: item.name });
          for (const part of parts) current = await current.getDirectoryHandle(part, { create: true });
          if (file) {
            const handle = await current.getFileHandle(basename, { create: true });
            const writer = await handle.createWritable();
            await file.stream().pipeTo(writer);
            feedback.textContent = `Zapisane pliki: ${++saved}. Katalog: ${folder}.`;
          }
        }
        feedback.textContent = `Gotowe. Pliki: ${saved}. Katalog: ${folder}.`;
      } catch (error) {
        feedback.textContent = error.name === 'AbortError' ? 'Anulowano wybór katalogu.' :
          `Rozpakowywanie przerwano. ${error.message} Zapisane wcześniej pliki znajdują się w utworzonym podkatalogu.`;
      } finally { control.disabled = false; }
    });
    return el('div', { class: 'stack' }, extractAll, feedback, table(['Wpis', 'Po rozpakowaniu', 'W ZIP', 'Pobranie'],
      entries.map(item => [item.name, bytesLabel(item.size), bytesLabel(item.zipped),
        item.directory ? 'Katalog' : button(`Pobierz ${item.name}`, event => extractOne(item, event.currentTarget))])));
  });
}
function sha256(root) {
  const [label, input] = field('Pliki do sprawdzenia', { type: 'file', multiple: true });
  const [expectedLabel, expected] = field('Oczekiwana suma SHA-256', { maxlength: 80, placeholder: '64 znaki szesnastkowe (opcjonalnie)' });
  panel(root, [label, expectedLabel, el('p', {}, 'Pliki są czytane porcjami. Suma porównuje zawartość bajt po bajcie i pozwala sprawdzić zgodność z oczekiwaną wartością.')], 'Oblicz SHA-256', async () => {
    const value = expected.value.trim().toLowerCase();
    if (value && !/^[0-9a-f]{64}$/.test(value)) throw new Error('Oczekiwana suma SHA-256 musi zawierać 64 cyfry szesnastkowe.');
    const hashes = await fileWork('hash', { files: Array.from(input.files) }, 240_000);
    const same = new Set(hashes.map(item => item.digest)).size === 1;
    return el('div', { class: 'stack' }, hashes.length > 1 && el('p', {}, same ? 'Wszystkie pliki mają tę samą sumę SHA-256.' : 'Pliki mają różne sumy SHA-256.'),
      table(['Plik', 'SHA-256', ...(value ? ['Porównanie'] : [])], hashes.map(item =>
        [item.name, item.digest, ...(value ? [item.digest === value ? 'Zgodna' : 'Różna'] : [])])),
      textResult(hashes.map(item => `${item.digest}  ${item.name.replace(/[\x00-\x1f]/g, '_')}`).join('\n') + '\n', 'SHA256SUMS.txt'));
  });
}
export const views = { laczpdf, dzielpdf, obrocpdf, fotopdf, pdfobrazy, zip, sha256 };
