import { canvasFile, canvasOf, withBitmap, inspectImage, limitDimensions } from './image-core.js';

const format = (kind) => ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[kind]);
const context = canvas => canvas.getContext('2d', { willReadFrequently: false });
function background(ctx, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
}
function ratio(source, target, letterbox) {
  return Math[letterbox ? 'min' : 'max'](target.width / source.width, target.height / source.height);
}
async function convert({ file, kind, quality }) {
  return withBitmap(file, bitmap => {
    const canvas = canvasOf(bitmap.width, bitmap.height);
    const ctx = context(canvas);
    if (kind === 'jpg') background(ctx, canvas.width, canvas.height, '#fff');
    ctx.drawImage(bitmap, 0, 0);
    return canvasFile(canvas, format(kind), quality);
  });
}
async function dimension({ file, x, y, w, h, outWidth, outHeight, keepRatio }) {
  return withBitmap(file, async bitmap => {
    const left = x ?? 0;
    const top = y ?? 0;
    const width = w ?? bitmap.width - left;
    const height = h ?? bitmap.height - top;
    if ([left, top, width, height].some(v => !Number.isInteger(v)) || left < 0 || top < 0 ||
        width <= 0 || height <= 0 || left + width > bitmap.width || top + height > bitmap.height) {
      throw new Error('Zaznacz prostokąt przycięcia wewnątrz pliku. Miary muszą być całkowite.');
    }
    const targetW = outWidth ?? (keepRatio && outHeight ? Math.max(1, Math.round(outHeight * width / height)) : width);
    const targetH = keepRatio ? Math.max(1, Math.round(targetW * height / width)) : outHeight ?? height;
    limitDimensions(targetW, targetH);
    const canvas = canvasOf(targetW, targetH);
    const ctx = context(canvas);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, left, top, width, height, 0, 0, targetW, targetH);
    return { file: await canvasFile(canvas), width: targetW, height: targetH };
  });
}
async function collage({ files, columns, cell, gap, color, fit }) {
  const count = files.length;
  if (count < 2 || count > 12 || files.reduce((a,f) => a+f.size,0) > 100 * 1024 ** 2) throw new Error('Wybierz od 2 do 12 obrazów (partia do 100 MB).');
  if (![columns, cell, gap].every(Number.isInteger) || columns < 1 || columns > 6 || cell < 100 || cell > 1200 || gap < 0 || gap > 100) {
    throw new Error('Podaj od 1 do 6 kolumn, kafelek od 100 do 1200 px i odstęp od 0 do 100 px.');
  }
  const cols = Math.min(columns, count);
  const rows = Math.ceil(count / cols);
  const canvas = canvasOf(cols * cell + (cols + 1) * gap, rows * cell + (rows + 1) * gap);
  const ctx = context(canvas);
  background(ctx, canvas.width, canvas.height, color);
  ctx.imageSmoothingQuality = 'high';
  for (const [i, file] of files.entries()) {
    await withBitmap(file, bitmap => {
      const x = gap + i % cols * (cell + gap);
      const y = gap + Math.floor(i / cols) * (cell + gap);
      const scale = ratio(bitmap, { width: cell, height: cell }, fit === 'inside');
      const width = scale * bitmap.width;
      const height = scale * bitmap.height;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, cell, cell); ctx.clip();
      ctx.drawImage(bitmap, x + (cell - width) / 2, y + (cell - height) / 2, width, height);
      ctx.restore();
    });
  }
  return { file: await canvasFile(canvas), width: canvas.width, height: canvas.height };
}
async function watermark({ file, text, color, opacity, percent, place }) {
  if (!text.trim() || text.length > 200) throw new Error('Wpisz od 1 do 200 znaków.');
  if (opacity < 0 || opacity > 100 || percent < 1 || percent > 45 || !Number.isFinite(opacity) || !Number.isFinite(percent)) {
    throw new Error('Podaj rozmiar od 1 do 45% oraz widoczność od 0 do 100%.');
  }
  return withBitmap(file, bitmap => {
    const canvas = canvasOf(bitmap.width, bitmap.height);
    const ctx = context(canvas);
    ctx.drawImage(bitmap, 0, 0);
    const font = Math.max(1, Math.round(Math.min(bitmap.width, bitmap.height) * percent / 100));
    const pad = Math.max(1, Math.min(bitmap.width, bitmap.height) * .03);
    const points = { br: [canvas.width - pad, canvas.height - pad, 'right', 'bottom'],
      bl: [pad, canvas.height - pad, 'left', 'bottom'], tl: [pad, pad, 'left', 'top'],
      tr: [canvas.width - pad, pad, 'right', 'top'], center: [canvas.width / 2, canvas.height / 2, 'center', 'middle'] };
    const [x, y, align, baseline] = points[place];
    ctx.font = `700 ${font}px sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillStyle = color;
    ctx.globalAlpha = opacity / 100;
    ctx.fillText(text, x, y, Math.max(1, canvas.width - 2 * pad));
    return canvasFile(canvas);
  });
}
async function metadata({ file }) {
  await inspectImage(file);
  const { parse } = await import('./vendor-exifr.mjs');
  const data = await parse(file, { tiff: true, ihdr: false, xmp: false, iptc: false, icc: false, gps: true, translateKeys: true });
  const clean = value => {
    if (value instanceof Date) return Number.isNaN(+value) ? 'Nieprawidłowa data' : value.toISOString();
    if (ArrayBuffer.isView(value)) return `Dane binarne (${value.byteLength} B)`;
    if (typeof value === 'string') return value.slice(0, 4000);
    if (Array.isArray(value)) return value.slice(0, 50).map(clean).join(', ');
    return typeof value === 'object' && value !== null ? String(value) : value;
  };
  return Object.entries(data ?? {}).slice(0, 400).map(([key, value]) => [key, clean(value)]);
}
export const operations = { convert, dimension, collage, watermark, metadata };
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ value: await operations[data.operation](data) });
  } catch (error) {
    self.postMessage({ error: error.message || 'Nie udało się przetworzyć obrazu.' });
  }
};
