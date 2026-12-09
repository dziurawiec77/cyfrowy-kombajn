import { canvasFile, canvasOf, limitDimensions } from './image-core.js';
import { assertPdf, parsePages } from './pdf-core.js';

const url = name => new URL('./' + name, import.meta.url).href;
export async function renderPdf({ file, pages, dpi, kind, password }, activeTasks) {
  await assertPdf(file);
  if (!Number.isInteger(dpi) || dpi < 36 || dpi > 300) throw new Error('Wpisz rozdzielczość od 36 do 300 dpi.');
  const { getDocument, GlobalWorkerOptions, AnnotationMode, VerbosityLevel } = await import('./pdf.min.mjs');
  GlobalWorkerOptions.workerSrc = url('pdf.worker.min.mjs');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (activeTasks.disposed) return [];
  const task = getDocument({ data: bytes, password, enableXfa: false, maxImageSize: 24_000_000,
    canvasMaxAreaInBytes: 96_000_000, useWorkerFetch: true, useSystemFonts: false, enableWebGPU: false,
    cMapUrl: url('pdf-assets/cmaps/'), cMapPacked: true, standardFontDataUrl: url('pdf-assets/standard_fonts/'),
    wasmUrl: url('pdf-assets/wasm/'), iccUrl: url('pdf-assets/iccs/'), verbosity: VerbosityLevel.ERRORS });
  activeTasks.task = task;
  const timer = setTimeout(() => { task.destroy().catch(() => {}); }, 75_000);
  try {
    const doc = await task.promise;
    const numbers = parsePages(pages, doc.numPages, { limit: 20 });
    const output = [];
    let pixels = 0;
    let bytesUsed = 0;
    for (const number of numbers) {
      const page = await doc.getPage(number + 1);
      const viewport = page.getViewport({ scale: dpi / 72 });
      const width = Math.ceil(viewport.width);
      const height = Math.ceil(viewport.height);
      limitDimensions(width, height);
      pixels += width * height;
      if (pixels > 56_000_000) throw new Error('Łączny limit to 56 milionów pikseli. Wybierz mniej stron lub niższe DPI.');
      const canvas = canvasOf(width, height);
      const render = page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE, background: '#ffffff' });
      await render.promise;
      const blob = await canvasFile(canvas, kind === 'jpg' ? 'image/jpeg' : 'image/png', .94);
      bytesUsed += blob.size;
      if (bytesUsed > 110 * 1024 ** 2) throw new Error('Wyniki przekraczają 110 MB. Podziel dokument na mniejsze zakresy stron.');
      output.push({ name: `strona-${number + 1}.${kind}`, file: blob, width, height });
      page.cleanup();
      canvas.width = canvas.height = 1;
    }
    return output;
  } catch (error) {
    if (error.name === 'PasswordException') throw new Error('Wpisz poprawne hasło do pliku PDF.');
    if (['InvalidPDFException', 'ResponseException', 'MissingPDFException'].includes(error.name)) {
      throw new Error('Nie udało się odczytać dokumentu PDF.');
    }
    if (/destroy|aborted|cancel/i.test(error.message) && !activeTasks.disposed) throw new Error('Przetwarzanie PDF zatrzymano po przekroczeniu limitu czasu.');
    throw error;
  } finally {
    clearTimeout(timer);
    await task.destroy().catch(() => {});
    if (activeTasks.task === task) activeTasks.task = null;
  }
}
