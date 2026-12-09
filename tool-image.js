import { button, choice, download, el, field, format, panel, report, table, toggle, workerCall } from './ui.js';
import { canvasOf, inspectImage, limitDimensions } from './image-core.js';
import { palette, rgbHex } from './colors-core.js';

const types = 'image/jpeg,image/png,image/webp,.jpeg,.jpg,.png,.webp';
const picField = (multiple = false) => field(multiple ? 'Pliki graficzne' : 'Plik graficzny', { type: 'file', accept: types, multiple });
const work = (operation, data) => workerCall(new URL('./image-worker.js', import.meta.url), { operation, ...data });
const basename = file => file.name.replace(/\.[^.]*$/, '').replace(/[\\/\x00-\x1f]/g, '_') || 'obraz';
const n = input => input.value === '' ? undefined : input.valueAsNumber;

function picture(file, name, size) {
  const url = URL.createObjectURL(file);
  const preview = el('img', { class: 'image-result', alt: 'Podgląd własnego obrazu po operacji', src: url,
    onload: () => URL.revokeObjectURL(url), onerror: () => URL.revokeObjectURL(url) });
  return el('div', { class: 'stack' }, size && el('p', {}, `${size.width} × ${size.height} px`), preview,
    el('div', { class: 'actions' }, button('Pobierz obraz', () => download(file, name))));
}
function konwersja(root) {
  const [label, input] = picField();
  const [kindLabel, kind] = choice('Format wyniku', [['png', 'PNG'], ['jpg', 'JPG'], ['webp', 'WebP']]);
  const [qualityLabel, quality] = field('Jakość JPG / WebP (%)', { type: 'number', min: 10, max: 100, value: 92 });
  panel(root, [label, el('div', { class: 'split' }, kindLabel, qualityLabel),
    el('p', {}, 'Obraz wynikowy zachowuje wymiary. Przezroczystość w JPG jest zastępowana bielą. Pliki animowane są zapisywane jako pojedyncza klatka.')], 'Konwertuj obraz', async () => {
    const file = input.files[0];
    const q = quality.valueAsNumber;
    if (kind.value !== 'png' && (!Number.isFinite(q) || q < 10 || q > 100)) throw new Error('Wpisz jakość od 10 do 100%.');
    const blob = await work('convert', { file, kind: kind.value, quality: kind.value === 'png' ? 1 : q / 100 });
    return picture(blob, basename(file) + '.' + kind.value);
  });
}
function przytnij(root) {
  const [label, input] = picField();
  const [xLabel, x] = field('Początek X (px)', { type: 'number', min: 0 });
  const [yLabel, y] = field('Początek Y (px)', { type: 'number', min: 0 });
  const [widthLabel, w] = field('Szerokość kadru (px)', { type: 'number', min: 1 });
  const [heightLabel, h] = field('Wysokość kadru (px)', { type: 'number', min: 1 });
  const [outWidthLabel, outWidth] = field('Szerokość wyniku (px)', { type: 'number', min: 1, max: 8192 });
  const [outHeightLabel, outHeight] = field('Wysokość wyniku (px)', { type: 'number', min: 1, max: 8192 });
  const [keepLabel, keep] = toggle('Zachowaj proporcje wydzielonego kadru', true);
  const status = report();
  input.addEventListener('change', async () => {
    const file = input.files[0];
    try {
      await inspectImage(file);
      const bitmap = await createImageBitmap(file);
      const dimensions = [bitmap.width, bitmap.height];
      bitmap.close();
      if (file === input.files[0]) status.textContent = `Wymiary po uwzględnieniu orientacji: ${dimensions.join(' × ')} px.`;
    } catch (error) { if (file === input.files[0]) status.textContent = error.message; }
  });
  outHeight.disabled = true;
  keep.addEventListener('change', () => { outHeight.disabled = keep.checked; });
  panel(root, [label, status, el('p', {}, 'Puste pola kadru obejmują cały dostępny obszar. Współrzędne liczymy od lewego górnego rogu.'), el('div', { class: 'split' }, xLabel, yLabel, widthLabel, heightLabel),
    el('h2', {}, 'Wymiary wyniku PNG'), keepLabel, el('div', { class: 'split' }, outWidthLabel, outHeightLabel)], 'Przytnij lub przeskaluj', async () => {
    const result = await work('dimension', { file: input.files[0], x: n(x), y: n(y), w: n(w), h: n(h), outWidth: n(outWidth),
      outHeight: keep.checked ? undefined : n(outHeight), keepRatio: keep.checked });
    return picture(result.file, 'obraz-po-zmianie.png', result);
  });
}
function kolaz(root) {
  const [label, input] = picField(true);
  const [colLabel, columns] = field('Liczba kolumn', { type: 'number', min: 1, max: 6, value: 2 });
  const [cellLabel, cell] = field('Bok kafelka (px)', { type: 'number', min: 100, max: 1200, value: 420 });
  const [gapLabel, gap] = field('Odstęp (px)', { type: 'number', min: 0, max: 100, value: 12 });
  const [colorLabel, color] = field('Kolor tła', { type: 'color', value: '#ffffff' });
  const [fitLabel, fit] = choice('Dopasowanie obrazów', [['inside', 'Cały obraz'], ['cover', 'Wypełnij kafelek i przytnij']]);
  panel(root, [label, el('div', { class: 'split' }, colLabel, cellLabel, gapLabel, colorLabel, fitLabel)], 'Utwórz kolaż', async () => {
    const result = await work('collage', { files: Array.from(input.files), columns: n(columns), cell: n(cell), gap: n(gap), color: color.value, fit: fit.value });
    return picture(result.file, 'kolaz.png', result);
  });
}
function znak(root) {
  const [label, input] = picField();
  const [textLabel, text] = field('Treść znaku wodnego', { maxlength: 200 });
  const [colorLabel, color] = field('Kolor napisu', { type: 'color', value: '#ffffff' });
  const [opacityLabel, opacity] = field('Krycie (%)', { type: 'number', min: 0, max: 100, value: 65 });
  const [sizeLabel, size] = field('Rozmiar (% krótszego boku)', { type: 'number', min: 1, max: 45, value: 8 });
  const [placeLabel, place] = choice('Pozycja', [['br', 'Prawy dolny róg'], ['bl', 'Lewy dolny róg'], ['tr', 'Prawy górny róg'], ['tl', 'Lewy górny róg'], ['center', 'Środek']]);
  panel(root, [label, textLabel, el('div', { class: 'split' }, colorLabel, opacityLabel, sizeLabel, placeLabel)], 'Dodaj znak wodny', async () => {
    const r = await work('watermark', { file: input.files[0], text: text.value, color: color.value, opacity: n(opacity), percent: n(size), place: place.value });
    return picture(r, 'znak-wodny.png');
  });
}
function exif(root) {
  const [label, input] = picField();
  panel(root, [label, el('p', {}, 'Odczyt obejmuje dostępne metadane EXIF, w tym model aparatu, parametry i ewentualne współrzędne GPS.')], 'Odczytaj EXIF', async () => {
    const data = await work('metadata', { file: input.files[0] });
    if (!data.length) return el('p', {}, 'W obrazie nie znaleziono danych EXIF.');
    const labels = { Make: 'Producent', Model: 'Model', ExposureTime: 'Czas ekspozycji', FNumber: 'Przysłona', DateTimeOriginal: 'Data wykonania',
      ISO: 'ISO', latitude: 'Szerokość geograficzna', longitude: 'Długość geograficzna', Orientation: 'Orientacja' };
    return el('div', { class: 'stack' }, table(['Pole EXIF', 'Wartość'], data.map(([key, value]) => [labels[key] ?? key, String(value)])),
      el('div', { class: 'actions' }, button('Pobierz metadane JSON', () => download(JSON.stringify(Object.fromEntries(data), null, 2), 'exif.json', 'application/json'))));
  });
}
function swatch(color) {
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  rect.setAttribute('width', '100%');
  rect.setAttribute('height', '100%');
  rect.setAttribute('fill', color);
  const img = document.createElementNS(rect.namespaceURI, 'svg');
  img.setAttribute('aria-hidden', 'true');
  img.setAttribute('class', 'swatch');
  img.append(rect);
  return img;
}
function palety(root) {
  const [label, color] = field('Kolor bazowy', { type: 'color', value: '#328166' });
  const [modeLabel, mode] = choice('Harmonia', [['analog', 'Analogiczna'], ['complement', 'Dopełniająca'], ['triad', 'Triada'], ['mono', 'Monochromatyczna']]);
  const controls = el('div', { class: 'split' }, label, modeLabel);
  const values = el('div', { class: 'palette-cards' });
  const status = report();
  let selected = [];
  function draw() {
    selected = palette(color.value, mode.value);
    status.textContent = '';
    values.replaceChildren(...selected.map(hex => el('div', { class: 'palette-card' }, swatch(hex), button(hex, async () => {
      try { await navigator.clipboard.writeText(hex); status.textContent = `Skopiowano ${hex}.`; }
      catch { status.textContent = `Kolor: ${hex}.`; }
    }, 'button secondary', { 'aria-label': `Skopiuj ${hex}` }))));
  }
  color.addEventListener('input', draw);
  mode.addEventListener('change', draw);
  root.append(controls, values, el('div', { class: 'actions' },
    button('Wylosuj kolor bazowy', () => { color.value = rgbHex(...crypto.getRandomValues(new Uint8Array(3))); draw(); }),
    button('Pobierz paletę CSS', () => download(':root {\n' + selected.map((c, i) => `  --kolor-${i + 1}: ${c};`).join('\n') + '\n}\n', 'paleta.css', 'text/css'))), status);
  draw();
}
function kolory(root) {
  const [label, input] = picField();
  let bitmap;
  let stopped = false;
  panel(root, [label, el('p', {}, 'Kliknij punkt na własnym obrazie albo podaj całkowite współrzędne piksela. Początek (0, 0) jest w lewym górnym rogu.')], 'Wczytaj obraz', async () => {
    bitmap?.close(); bitmap = undefined;
    const file = input.files[0];
    await inspectImage(file);
    const current = await createImageBitmap(file);
    if (stopped) { current.close(); return; }
    bitmap = current;
    limitDimensions(bitmap.width, bitmap.height);
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
    const preview = canvasOf(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
    preview.className = 'image-result picker-preview';
    preview.setAttribute('aria-label', 'Podgląd obrazu do wyboru piksela');
    preview.getContext('2d').drawImage(bitmap, 0, 0, preview.width, preview.height);
    const [xLabel, x] = field('Współrzędna X', { type: 'number', min: 0, max: bitmap.width - 1, value: 0 });
    const [yLabel, y] = field('Współrzędna Y', { type: 'number', min: 0, max: bitmap.height - 1, value: 0 });
    const output = report();
    const tile = el('div', { class: 'actions' });
    const pixel = canvasOf(1, 1).getContext('2d', { willReadFrequently: true });
    function samplePixel() {
      const px = x.valueAsNumber;
      const py = y.valueAsNumber;
      if (!Number.isInteger(px) || !Number.isInteger(py) || px < 0 || py < 0 || px >= bitmap.width || py >= bitmap.height) {
        output.textContent = 'Wpisz poprawne współrzędne wewnątrz obrazu.'; return;
      }
      pixel.clearRect(0, 0, 1, 1);
      pixel.drawImage(bitmap, px, py, 1, 1, 0, 0, 1, 1);
      const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
      const hex = rgbHex(r, g, b);
      output.textContent = `${hex} · RGB(${r}, ${g}, ${b}) · Krycie ${format(a / 255 * 100, 1)}%`;
      tile.replaceChildren(swatch(hex));
    }
    preview.addEventListener('click', event => {
      const rect = preview.getBoundingClientRect();
      x.value = Math.max(0, Math.min(bitmap.width - 1, Math.floor((event.clientX - rect.x) / rect.width * bitmap.width)));
      y.value = Math.max(0, Math.min(bitmap.height - 1, Math.floor((event.clientY - rect.y) / rect.height * bitmap.height)));
      samplePixel();
    });
    samplePixel();
    return el('div', { class: 'stack' }, preview, el('div', { class: 'split' }, xLabel, yLabel),
      el('div', { class: 'actions' }, button('Pobierz kolor piksela', samplePixel)), tile, output);
  });
  return () => { stopped = true; bitmap?.close(); };
}
export const views = { konwersja, przytnij, kolaz, znak, exif, palety, kolory };
