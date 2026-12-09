import { area, choice, el, field, workerCall } from './ui.js';

export function csvControls({ paste = true } = {}) {
  const [fileLabel, file] = field('Plik CSV lub TSV', { type: 'file', accept: '.csv,.tsv,.txt,text/csv,text/tab-separated-values' });
  const [sepLabel, separator] = choice('Separator pól', [
    ['auto', 'Wykryj automatycznie'], [';', 'Średnik (;)'], [',', 'Przecinek (,)'], ['\t', 'Tabulator'], ['|', 'Kreska pionowa (|)']
  ]);
  const [encodingLabel, encoding] = choice('Kodowanie pliku', [
    ['utf-8', 'UTF-8 (z wykryciem BOM)'], ['windows-1250', 'Windows-1250'], ['windows-1252', 'Windows-1252'], ['utf-16le', 'UTF-16 LE']
  ]);
  const [textLabel, text] = area('Lub wklej dane CSV', '', 5);
  text.maxLength = 1_000_000;
  return {
    elements: [fileLabel, ...(paste ? [textLabel] : []), el('div', { class: 'split' }, sepLabel, encodingLabel)],
    parse: (kind) => workerCall(new URL('./csv-worker.js', import.meta.url), {
      kind, file: file.files[0], text: text.value, separator: separator.value, encoding: encoding.value
    })
  };
}
