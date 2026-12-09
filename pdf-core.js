const mib = 1024 ** 2;
export const maxPdf = 25 * mib;

export async function assertPdf(file) {
  if (!file || file.size < 8 || file.size > maxPdf) throw new Error('Wybierz plik PDF do 25 MB.');
  const sample = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer());
  if (!/%PDF-[12]\.\d/.test(sample)) throw new Error('Plik nie ma nagłówka PDF.');
}

export function parsePages(input, count, { allowEmpty = false, limit = 1000 } = {}) {
  const clean = input.trim();
  if (!Number.isInteger(count) || count < 1 || count > 10000) throw new Error('Dokument może zawierać od 1 do 10 000 stron.');
  if (clean.length > 10_000) throw new Error('Zapis zakresu stron jest zbyt długi.');
  if (!clean && allowEmpty) return [];
  const tokens = clean ? clean.split(/\s*[,;]\s*|\s+/).filter(Boolean) : [`1-${count}`];
  if (!tokens.length) throw new Error('Wpisz numery lub zakresy stron.');
  const seen = new Set();
  for (const token of tokens) {
    const match = /^(\d+)(?:[-–](\d+))?$/.exec(token);
    if (!match) throw new Error(`Nieprawidłowy zakres stron: ${token}.`);
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || first > count || last < 1 || last > count) throw new Error(`Strony muszą należeć do zakresu 1–${count}.`);
    const step = first <= last ? 1 : -1;
    for (let i = first; ; i += step) {
      if (seen.has(i - 1)) throw new Error(`Strona ${i} została podana więcej niż raz.`);
      seen.add(i - 1);
      if (seen.size > limit) throw new Error(`Jedna operacja obejmuje maksymalnie ${limit} stron.`);
      if (i === last) break;
    }
  }
  return [...seen];
}
