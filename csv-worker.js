import { csv, decimal, normalizeHeaders, summarize } from './csv-core.js';

function csvInput(data) {
  if (!data.file) return Promise.resolve(data.text);
  if (data.file.size > 18 * 1024 * 1024) throw new Error('Wybierz plik CSV do 18 MB.');
  return data.file.arrayBuffer().then(buffer => {
    const bom = new Uint8Array(buffer, 0, Math.min(3, buffer.byteLength));
    const encoding = bom[0] === 255 && bom[1] === 254 ? 'utf-16le'
      : bom[0] === 254 && bom[1] === 255 ? 'utf-16be' : data.encoding;
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(buffer);
    } catch {
      return new TextDecoder('windows-1250').decode(buffer);
    }
  });
}
self.onmessage = async ({ data }) => {
  try {
    const { rows, separator } = csv(await csvInput(data), data.separator);
    let headers = normalizeHeaders(rows.shift());
    const width = rows.reduce((max, row) => Math.max(max, row.length), headers.length);
    if (width > headers.length) headers = normalizeHeaders([...headers, ...Array(width - headers.length).fill('')]);
    if (data.kind === 'log') {
      const date = headers.findIndex(name => /^(?:data|date)(?:\s*\[.*\])?$/i.test(name));
      const time = headers.findIndex(name => /^(?:godzina|czas|time|timestamp|date\s*and\s*time)(?:\s*\[.*\])?$/i.test(name));
      const labelColumns = [...new Set([date, time].filter(i => i >= 0))];
      const labels = rows.map((row, i) => labelColumns.map(c => row[c]).filter(Boolean).join(' ') || String(i + 1));
      const columns = headers.flatMap((name, i) => {
        if (labelColumns.includes(i)) return [];
        const values = rows.map(row => decimal(row[i]));
        const summary = summarize(values);
        return summary ? [{ name, values, ...summary }] : [];
      });
      self.postMessage({ value: { columns, labels, separator, total: rows.length } });
    } else {
      self.postMessage({ value: { headers, rows, separator } });
    }
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
