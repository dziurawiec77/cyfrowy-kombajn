export function decimal(raw) {
  const cleaned = String(raw ?? '').trim().replace(/[\u00a0\u202f ]/g, '').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(cleaned)) return NaN;
  return Number(cleaned);
}
function separatorScore(text, separator) {
  const counts = [];
  let quoted = false;
  let fields = 1;
  for (let i = 0; i < text.length && counts.length < 20; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted && char === separator) fields++;
    else if (!quoted && (char === '\r' || char === '\n')) {
      if (fields > 1 || text[i - 1] !== '\n') counts.push(fields);
      if (char === '\r' && text[i + 1] === '\n') i++;
      fields = 1;
    }
  }
  if (fields > 1) counts.push(fields);
  if (!counts.length || counts[0] < 2) return 0;
  return counts.filter(n => n === counts[0]).length / counts.length + Math.min(counts[0], 2000) / 4000;
}
export function csv(text, separator = 'auto') {
  let data = String(text).replace(/^\uFEFF/, '');
  const declaration = data.match(/^sep=([,;\t|])(?:\r\n|\n|\r)/i);
  if (declaration) {
    if (separator === 'auto') separator = declaration[1];
    data = data.slice(declaration[0].length);
  }
  if (!data.trim()) throw new Error('Dane CSV są puste.');
  if (data.length > 18_000_000) throw new Error('Dane CSV mogą mieć do 18 milionów znaków.');
  if (separator === 'auto') {
    separator = [';', ',', '\t', '|'].map(s => [s, separatorScore(data, s)]).sort((a, b) => b[1] - a[1])[0][0];
  }
  if (![',', ';', '\t', '|'].includes(separator)) throw new Error('Wybierz prawidłowy separator.');
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  let afterQuote = false;
  let cells = 0;
  function saveValue() {
    row.push(value);
    value = '';
    afterQuote = false;
    if (++cells > 1_800_000 || row.length > 1500) throw new Error('CSV przekracza limit 1,8 mln pól lub 1500 kolumn.');
  }
  function saveRow() {
    saveValue();
    if (row.some(entry => entry !== '')) rows.push(row);
    row = [];
    if (rows.length > 100_001) throw new Error('CSV może zawierać do 100 000 wierszy danych.');
  }
  for (let i = 0; i < data.length; i++) {
    const char = data[i];
    if (quoted) {
      if (char === '"') {
        if (data[i + 1] === '"') { value += '"'; i++; }
        else { quoted = false; afterQuote = true; }
      } else value += char;
    } else if (char === separator) saveValue();
    else if (char === '\n' || char === '\r') {
      saveRow();
      if (char === '\r' && data[i + 1] === '\n') i++;
    } else if (char === '"' && value === '' && !afterQuote) quoted = true;
    else if (afterQuote && (char === ' ' || char === '\t')) continue;
    else if (afterQuote || char === '"') throw new Error(`Nieprawidłowy cudzysłów w wierszu danych ${rows.length + 1}.`);
    else value += char;
  }
  if (quoted) throw new Error('Brakuje domykającego cudzysłowu w CSV.');
  if (value !== '' || afterQuote || row.length) saveRow();
  if (!rows.length) throw new Error('Dane CSV nie zawierają wierszy.');
  return { rows, separator };
}
export function normalizeHeaders(row) {
  const used = new Set();
  return row.map((name, i) => {
    const value = name.trim() || `Kolumna ${i + 1}`;
    let unique = value;
    let suffix = 2;
    while (used.has(unique)) unique = `${value} (${suffix++})`;
    used.add(unique);
    return unique;
  });
}
export function csvText(rows, separator = ';', spreadsheetSafe = false) {
  const encode = (raw) => {
    let value = raw === null || raw === undefined ? '' : typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
    if (spreadsheetSafe && typeof raw === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(value) && !Number.isFinite(decimal(value))) {
      value = "'" + value;
    }
    return /["\n\r]/.test(value) || value.includes(separator) ? `"${value.replaceAll('"', '""')}"` : value;
  };
  return rows.map(row => row.map(encode).join(separator)).join('\r\n');
}
export function summarize(values) {
  let min = Infinity;
  let max = -Infinity;
  let average = 0;
  let n = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    min = Math.min(value, min);
    max = Math.max(value, max);
    average += (value - average) / ++n;
  }
  return n ? { min, max, average, n } : null;
}
