import { decimal } from './csv-core.js';

export function sample(text, min = 1) {
  const values = text.split(/[;\n\r\t]+/).map(x => x.trim()).filter(Boolean).map(decimal);
  if (values.length < min || values.length > 20000 || values.some(x => !Number.isFinite(x) || Math.abs(x) > 1e100)) {
    throw new Error(`Podaj od ${min} do 20 000 poprawnych liczb, każdą w osobnym wierszu lub oddzielonych średnikiem.`);
  }
  return values;
}
function quantile(sorted, p) {
  const rank = (sorted.length - 1) * p;
  const first = Math.floor(rank);
  return sorted[first] + (sorted[Math.ceil(rank)] - sorted[first]) * (rank - first);
}
export function describe(values) {
  const sorted = [...values].sort((a, b) => a - b);
  let mean = 0;
  let m2 = 0;
  values.forEach((value, i) => {
    const delta = value - mean;
    mean += delta / (i + 1);
    m2 += delta * (value - mean);
  });
  const n = values.length;
  const variance = n > 1 ? Math.max(0, m2 / (n - 1)) : null;
  const q1 = quantile(sorted, .25);
  const q3 = quantile(sorted, .75);
  return { n, mean, median: quantile(sorted, .5), min: sorted[0], max: sorted.at(-1), q1, q3, iqr: q3 - q1,
    range: sorted.at(-1) - sorted[0], variance, sd: variance === null ? null : Math.sqrt(variance) };
}
export function ranks(values) {
  const ordered = values.map((value, i) => ({ value, i })).sort((a, b) => a.value - b.value);
  const output = Array(values.length);
  for (let start = 0; start < ordered.length;) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].value === ordered[start].value) end++;
    const average = (start + 1 + end) / 2;
    for (let i = start; i < end; i++) output[ordered[i].i] = average;
    start = end;
  }
  return output;
}
export function pearson(x, y) {
  if (x.length < 2 || x.length !== y.length) throw new Error('Zbiory X i Y muszą mieć tę samą długość i co najmniej dwie pary.');
  let mx = 0;
  let my = 0;
  let dx2 = 0;
  let dy2 = 0;
  let cross = 0;
  x.forEach((value, i) => {
    const dx = value - mx;
    const dy = y[i] - my;
    mx += dx / (i + 1);
    my += dy / (i + 1);
    dx2 += dx * (value - mx);
    dy2 += dy * (y[i] - my);
    cross += dx * (y[i] - my);
  });
  if (dx2 <= 0 || dy2 <= 0) throw new Error('Korelacja jest nieokreślona dla zmiennej o zerowym zróżnicowaniu.');
  return Math.max(-1, Math.min(1, (cross / Math.sqrt(dx2)) / Math.sqrt(dy2)));
}

const coefficients = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406,
  12.507343278686905, -.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
function logGamma(z) {
  if (z < .5) return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
  const zm = z - 1;
  const a = coefficients.reduce((sum, coeff, i) => sum + coeff / (zm + i + 1), .9999999999998099);
  const t = zm + 7.5;
  return .5 * Math.log(2 * Math.PI) + (zm + .5) * Math.log(t) - t + Math.log(a);
}
const tiny = 1e-300;
const nonzero = x => Math.abs(x) >= tiny ? x : x < 0 ? -tiny : tiny;
const probability = x => Math.max(0, Math.min(1, x));
function gammaQ(a, x) {
  if (x === 0) return 1;
  if (!Number.isFinite(x)) return 0;
  const factor = Math.exp(-x + a * Math.log(x) - logGamma(a));
  if (x < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let i = 1; i <= 5000; i++) {
      term *= x / (a + i);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 2e-14) break;
    }
    return probability(1 - sum * factor);
  }
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / nonzero(b);
  let h = d;
  for (let i = 1; i <= 5000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = 1 / nonzero(an * d + b);
    c = nonzero(b + an / c);
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 2e-14) break;
  }
  return probability(factor * h);
}
function betaFraction(a, b, x) {
  let c = 1;
  let d = 1 / nonzero(1 - (a + b) * x / (a + 1));
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    const mm = 2 * m;
    let k = m * (b - m) * x / ((a + mm - 1) * (a + mm));
    d = 1 / nonzero(1 + k * d);
    c = nonzero(1 + k / c);
    h *= d * c;
    k = -(a + m) * (a + b + m) * x / ((a + mm) * (a + mm + 1));
    d = 1 / nonzero(1 + k * d);
    c = nonzero(1 + k / c);
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 2e-14) break;
  }
  return h;
}
function beta(a, b, x) {
  if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
  const scale = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return probability(x < (a + 1) / (a + b + 2) ? scale * betaFraction(a, b, x) / a : 1 - scale * betaFraction(b, a, 1 - x) / b);
}
function quantileFor(tail, confidence) {
  if (!Number.isFinite(confidence) || confidence < .5 || confidence > .9999) {
    throw new Error('Poziom ufności musi wynosić od 50% do 99,99%.');
  }
  let low = 0;
  let high = 10000;
  for (let i = 0; i < 80; i++) {
    const middle = (low + high) / 2;
    if (tail(middle) > 1 - confidence) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
export const normalCritical = confidence => quantileFor(z => gammaQ(.5, z * z / 2), confidence);
export const tCritical = (confidence, df) => quantileFor(t => beta(df / 2, .5, df / (df + t * t)), confidence);

export function sampleSize(confidence, margin, share, population) {
  if (!Number.isFinite(margin) || margin <= 0 || margin >= 1 || !Number.isFinite(share) || share <= 0 || share >= 1) {
    throw new Error('Margines błędu i zakładana proporcja muszą leżeć między 0% a 100%.');
  }
  if (population !== null && (!Number.isSafeInteger(population) || population < 1)) throw new Error('Populacja musi być dodatnią liczbą całkowitą.');
  const z = normalCritical(confidence);
  const initial = z * z * share * (1 - share) / margin ** 2;
  const corrected = population === null ? initial : population / (1 + (population - 1) / initial);
  if (!Number.isFinite(corrected) || corrected > Number.MAX_SAFE_INTEGER) throw new Error('Margines daje wynik poza zakresem kalkulatora.');
  return { size: Math.max(1, Math.ceil(corrected)), initial, z };
}
export function meanInterval(values, confidence) {
  const { n, mean, sd } = describe(values);
  if (n < 2) throw new Error('Wymagane są co najmniej dwie obserwacje.');
  const critical = tCritical(confidence, n - 1);
  const margin = critical * sd / Math.sqrt(n);
  return { n, estimate: mean, low: mean - margin, high: mean + margin, critical };
}
export function wilson(success, total, confidence) {
  if (!Number.isSafeInteger(total) || total < 1 || !Number.isSafeInteger(success) || success < 0 || success > total) {
    throw new Error('Liczba sukcesów musi być całkowita od 0 do liczby prób. Liczba prób musi być dodatnia.');
  }
  const estimate = success / total;
  const critical = normalCritical(confidence);
  const term = critical * critical / total;
  const center = (estimate + term / 2) / (1 + term);
  const radius = critical * Math.sqrt(estimate * (1 - estimate) / total + term / (4 * total)) / (1 + term);
  return { n: total, estimate, low: probability(center - radius), high: probability(center + radius), critical };
}
function countValue(raw) {
  const value = decimal(raw);
  if (!Number.isSafeInteger(value) || value < 0 || value > 1e12) throw new Error('Liczebności muszą być liczbami całkowitymi od 0 do 10¹².');
  return value;
}
function chiOutput(observed, expected, df, n) {
  let chi = 0;
  let small = 0;
  let verySmall = 0;
  let categories = 0;
  for (const [i, row] of observed.entries()) {
    for (const [j, value] of row.entries()) {
      const e = expected[i][j];
      small += Number(e < 5);
      verySmall += Number(e < 1);
      chi += (value - e) ** 2 / e;
      categories++;
    }
  }
  return { n, expected, chi, df, p: gammaQ(df / 2, chi / 2), small, verySmall, categories };
}
export function chiIndependence(cells) {
  if (cells.length < 2 || cells[0].length < 2 || cells.length > 30 || cells[0].length > 30 ||
      cells.some(row => row.length !== cells[0].length)) throw new Error('Podaj prostokątną tabelę liczebności w rozmiarze od 2×2 do 30×30.');
  const observed = cells.map(row => row.map(countValue));
  const sum = values => values.reduce((a, b) => a + b, 0);
  const rows = observed.map(sum);
  const columns = observed[0].map((_, i) => sum(observed.map(row => row[i])));
  if ([...rows, ...columns].includes(0)) throw new Error('Każdy wiersz i każda kolumna muszą mieć dodatnią sumę.');
  const n = sum(rows);
  const output = chiOutput(observed, rows.map(row => columns.map(col => row * col / n)), (rows.length - 1) * (columns.length - 1), n);
  return { ...output, v: Math.sqrt(output.chi / (n * Math.min(rows.length - 1, columns.length - 1))) };
}
export function chiFit(counts, probabilities) {
  if (counts.length < 2 || counts.length > 30 || counts.length !== probabilities.length) throw new Error('Podaj od 2 do 30 liczebności oraz tyle samo proporcji.');
  const observed = counts.map(countValue);
  const total = observed.reduce((a, b) => a + b, 0);
  const sum = probabilities.reduce((a, b) => a + b, 0);
  if (total <= 0 || probabilities.some(x => x <= 0) || Math.abs(sum - 1) > 1e-8) {
    throw new Error('Liczebność całkowita musi być dodatnia, a dodatnie proporcje muszą sumować się do 1.');
  }
  return chiOutput([observed], [probabilities.map(p => p * total)], observed.length - 1, total);
}
export function weighted(grades, weights) {
  if (!grades.length || grades.length !== weights.length || weights.some(w => w < 0)) throw new Error('Podaj pary ocen i nieujemnych wag.');
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error('Suma wag musi być dodatnia.');
  return { sum, result: grades.reduce((a, value, i) => a + value * (weights[i] / sum), 0) };
}
