import { PDFArray, PDFDict, PDFDocument, PDFName, degrees } from './vendor-pdf-lib.mjs';
import { assertPdf, parsePages } from './pdf-core.js';
import { canvasFile, canvasOf, withBitmap } from './image-core.js';

const mib = 1024 ** 2;
const keepAnnotation = new Set(['/Text', '/FreeText', '/Line', '/Square', '/Circle', '/Polygon', '/PolyLine',
  '/Highlight', '/Underline', '/Squiggly', '/StrikeOut', '/Stamp', '/Caret', '/Ink']);
const key = PDFName.of;
function removeActive(page) {
  page.node.delete(key('AA'));
  page.node.delete(key('PresSteps'));
  const annotations = page.node.lookupMaybe(key('Annots'), PDFArray);
  if (!annotations) return;
  for (let i = annotations.size() - 1; i >= 0; i--) {
    const item = annotations.lookupMaybe(i, PDFDict);
    if (!item || !keepAnnotation.has(item.get(key('Subtype'))?.toString())) annotations.remove(i);
    else for (const name of ['A', 'AA', 'JS', 'FS', 'Sound', 'Movie', 'RichMediaContent']) item.delete(key(name));
  }
}
async function load(file) {
  await assertPdf(file);
  try {
    return await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false, capNumbers: true });
  } catch (error) {
    if (error?.name === 'EncryptedPDFError' || /encrypt/i.test(error?.message ?? '')) {
      throw new Error('Ten plik jest zaszyfrowany. Do edycji wybierz kopię bez szyfrowania.');
    }
    throw new Error('Nie udało się odczytać struktury PDF. Plik może być uszkodzony lub nieobsługiwany.');
  }
}
async function save(pdf) {
  const bytes = await pdf.save({ addDefaultPage: false, updateFieldAppearances: false });
  if (bytes.length > 150 * mib) throw new Error('Wynikowy PDF przekracza 150 MB.');
  return new Blob([bytes], { type: 'application/pdf' });
}
async function attach(output, source, order, rotatePages, turn) {
  const pages = await output.copyPages(source, order);
  for (const [i, page] of pages.entries()) {
    removeActive(page);
    if (rotatePages?.has(order[i])) {
      const current = page.getRotation().angle;
      page.setRotation(degrees(((current + turn) % 360 + 360) % 360));
    }
    output.addPage(page);
  }
  return pages.length;
}
async function merge({ files }) {
  if (files.length < 2 || files.length > 15 || files.reduce((a, file) => a + file.size, 0) > 85 * mib) {
    throw new Error('Wybierz od 2 do 15 plików PDF o łącznym rozmiarze do 85 MB.');
  }
  const output = await PDFDocument.create();
  let total = 0;
  for (const file of files) {
    const pdf = await load(file);
    const count = pdf.getPageCount();
    if (!count || total + count > 1000) throw new Error('Dokumenty muszą zawierać co najmniej jedną i maksymalnie 1000 stron łącznie.');
    total += await attach(output, pdf, pdf.getPageIndices());
  }
  return { file: await save(output), count: total };
}
async function split({ file, range, individual }) {
  const pdf = await load(file);
  const pages = parsePages(range, pdf.getPageCount(), { limit: individual ? 40 : 1000 });
  if (individual) {
    const output = [];
    let bytes = 0;
    for (const index of pages) {
      const one = await PDFDocument.create();
      await attach(one, pdf, [index]);
      const file = await save(one);
      bytes += file.size;
      if (bytes > 150 * mib) throw new Error('Łączny rozmiar wynikowych PDF przekracza 150 MB.');
      output.push({ file, name: `strona-${index + 1}.pdf` });
    }
    return { files: output, count: pages.length };
  }
  const output = await PDFDocument.create();
  await attach(output, pdf, pages);
  return { file: await save(output), count: pages.length };
}
async function rotate({ file, order, selection, angle }) {
  const pdf = await load(file);
  const count = pdf.getPageCount();
  const indices = parsePages(order, count);
  if (indices.length !== count) throw new Error('Nowa kolejność musi zawierać każdą stronę dokładnie raz.');
  const rotatePages = parsePages(selection, count);
  if (![0, 90, 180, 270].includes(angle)) throw new Error('Wybierz obrót o wielokrotność 90°.');
  const out = await PDFDocument.create();
  await attach(out, pdf, indices, new Set(rotatePages), angle);
  return { file: await save(out), count };
}
async function photoPdf({ files, paper }) {
  if (!files.length || files.length > 15 || files.reduce((a, f) => a + f.size, 0) > 85 * mib) {
    throw new Error('Wybierz od 1 do 15 zdjęć o łącznym rozmiarze do 85 MB.');
  }
  const document = await PDFDocument.create();
  let packed = 0;
  for (const file of files) {
    await withBitmap(file, async bitmap => {
      const landscape = bitmap.width > bitmap.height;
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      const canvas = canvasOf(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await canvasFile(canvas, 'image/jpeg', 0.94);
      packed += blob.size;
      if (packed > 110 * mib) throw new Error('Łączny rozmiar zakodowanych zdjęć przekracza 110 MB.');
      const image = await document.embedJpg(await blob.arrayBuffer());
      const [width, height] = paper === 'native' ? [bitmap.width * .75, bitmap.height * .75] :
        ((!landscape && paper === 'auto') || paper === 'portrait') ? [595.28, 841.89] : [841.89, 595.28];
      const margin = paper === 'native' ? 0 : 20;
      const fit = Math.min((width - 2 * margin) / image.width, (height - 2 * margin) / image.height);
      const page = document.addPage([width, height]);
      const w = fit * image.width;
      const h = fit * image.height;
      page.drawImage(image, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h });
    });
  }
  return { file: await save(document), count: files.length };
}

const operations = { merge, split, rotate, photoPdf, count: async ({ file }) => (await load(file)).getPageCount() };
self.onmessage = async ({ data }) => {
  try {
    self.postMessage({ value: await operations[data.operation](data) });
  } catch (error) {
    self.postMessage({ error: error.message || 'Nie udało się przetworzyć dokumentu.' });
  }
};
