import { area, button, choice, download, el, field, format, panel, table, textResult } from './ui.js';
import { csv, csvText, decimal } from './csv-core.js';
import { csvControls } from './csv-view.js';
import { plot } from './chart.js';
import { chiFit, chiIndependence, describe, meanInterval, pearson, ranks, sample, sampleSize, weighted, wilson } from './stats-core.js';
import { apa, fiszki } from './study-helpers.js';

const pretty = (n, digits = 6) => n === null ? '—' :
  (n !== 0 && (Math.abs(n) < 10 ** -digits || Math.abs(n) >= 1e15)) ? n.toExponential(4).replace('.', ',') : format(n, digits);
const stats = rows => table(['Miara', 'Wynik'], rows.map(([name, value]) => [name, typeof value === 'string' ? value : pretty(value)]));

function dataArea(label = 'Dane liczbowe') {
  const result = area(label, '', 6);
  result[1].maxLength = 800_000;
  return result;
}
const instructions = 'Wpisz liczby w osobnych wierszach lub rozdziel je średnikiem. Możesz używać przecinka dziesiętnego.';
function method(formula, assumption, interpretation) {
  return el('details', { open: true }, el('summary', {}, 'Metoda, założenia i interpretacja'),
    el('div', { class: 'stack sources' }, el('p', {}, formula), el('p', {}, assumption), el('p', {}, interpretation)));
}
function opisowa(root) {
  const [label, input] = dataArea();
  panel(root, [label, el('p', {}, instructions)], 'Oblicz statystyki', () => {
    const r = describe(sample(input.value));
    return el('div', { class: 'stack' }, stats([
      ['Liczebność', r.n], ['Średnia', r.mean], ['Mediana', r.median], ['Minimum', r.min], ['Maksimum', r.max],
      ['Pierwszy kwartyl', r.q1], ['Trzeci kwartyl', r.q3], ['Rozstęp międzykwartylowy', r.iqr], ['Rozstęp', r.range],
      ['Wariancja próby', r.variance], ['Odchylenie standardowe próby', r.sd]
    ]), method('Średnia arytmetyczna, kwartyle interpolowane metodą typu 7, wariancja próby z mianownikiem n−1.',
      'Wszystkie wartości muszą mieć porównywalną jednostkę. Przy jednej obserwacji wariancja i odchylenie próby są nieokreślone.',
      'Mediana i kwartyle opisują położenie odporniej na skrajne wyniki niż średnia. Rozstęp międzykwartylowy obejmuje środkową połowę rozkładu.'));
  });
}
function korelacja(root) {
  const [a, x] = dataArea('Zmienna X');
  const [b, y] = dataArea('Zmienna Y');
  panel(root, [el('div', { class: 'split' }, a, b), el('p', {}, instructions + ' Wiersze X i Y muszą odpowiadać tym samym obserwacjom.')], 'Oblicz korelacje', () => {
    const xs = sample(x.value, 2);
    const ys = sample(y.value, 2);
    const r = pearson(xs, ys);
    const rs = pearson(ranks(xs), ranks(ys));
    const direction = value => Math.abs(value) < 1e-10 ? 'bliska zeru' : value < 0 ? 'ujemna' : 'dodatnia';
    return el('div', { class: 'stack' }, stats([['Liczba par', xs.length], ['Pearson r', r], ['Spearman ρ', rs]]),
      method('Pearson to standaryzowana współzmienność par. Spearman to Pearson obliczony na rangach, z uśrednieniem rang przy remisach.',
        'Paruj tylko zgodne obserwacje. Stała zmienna wyklucza korelację. Pomiar Pearsona jest wrażliwy na obserwacje odstające, Spearmana na liczne remisy.',
        `Korelacja liniowa jest ${direction(r)}, a monotoniczna ${direction(rs)}. Wyniki opisują zależność w podanych parach. Związek przyczynowy wymaga odrębnych podstaw.`));
  });
}
function numeric(label, value, optional = false) {
  return field(label, { inputmode: 'decimal', value, maxlength: 40, placeholder: optional ? 'opcjonalnie' : null });
}
function liczebnosc(root) {
  const [a, confidence] = numeric('Poziom ufności (%)', '95');
  const [b, margin] = numeric('Margines błędu (punkty procentowe)', '5');
  const [c, share] = numeric('Przewidywana proporcja (%)', '50');
  const [d, population] = numeric('Liczebność populacji', '', true);
  panel(root, [el('div', { class: 'split' }, a, b, c, d)], 'Oblicz liczebność', () => {
    const r = sampleSize(decimal(confidence.value) / 100, decimal(margin.value) / 100, decimal(share.value) / 100,
      population.value.trim() ? decimal(population.value) : null);
    return el('div', { class: 'stack' }, stats([['Minimalna liczebność', r.size], ['Wstępna liczebność dla dużej populacji', r.initial], ['Kwantyl z', r.z]]),
      method('n₀ = z² × p × (1 − p) / e². Dla skończonej populacji stosujemy korektę N / (1 + (N − 1) / n₀), a wynik zaokrąglamy w górę.',
        'Przybliżenie dla estymacji proporcji w prostej próbie losowej. Wynik nie uwzględnia odmów, braków odpowiedzi, efektu schematu złożonego ani testowania hipotez.',
        'Podana liczebność dotyczy ukończonych obserwacji. Przy nieznanej proporcji 50% daje największą zaplanowaną próbę w tym modelu.'));
  });
}
function ufnosc(root) {
  const [modeLabel, mode] = choice('Przedział dla', [['mean', 'Średniej – t Studenta'], ['proportion', 'Proporcji – Wilson']]);
  const [levelLabel, conf] = numeric('Poziom ufności (%)', '95');
  const [valuesLabel, values] = dataArea('Pomiary próby');
  const [a, ok] = numeric('Liczba sukcesów', '');
  const [b, n] = numeric('Liczba prób', '');
  const proportions = el('div', { class: 'split', hidden: true }, a, b);
  mode.addEventListener('change', () => {
    proportions.hidden = mode.value === 'mean';
    valuesLabel.hidden = mode.value !== 'mean';
  });
  panel(root, [modeLabel, levelLabel, valuesLabel, proportions, el('p', {}, instructions)], 'Wyznacz przedział', () => {
    const level = decimal(conf.value) / 100;
    const mean = mode.value === 'mean';
    const result = mean ? meanInterval(sample(values.value, 2), level) : wilson(decimal(ok.value), decimal(n.value), level);
    const measure = value => mean ? pretty(value) : pretty(value * 100) + '%';
    return el('div', { class: 'stack' }, stats([['Liczebność', result.n], ['Estymata', measure(result.estimate)], ['Dolna granica', measure(result.low)], ['Górna granica', measure(result.high)]]),
      method(mean ? 'Dwustronny przedział t Studenta: średnia ± t × s / √n.' : 'Dwustronny przedział Wilsona dla proporcji dwumianowej bez korekty ciągłości.',
        mean ? 'Zakładamy niezależne obserwacje. Przy małej próbie ważna jest normalność rozkładu i brak silnych wartości odstających.' :
          'Zakładamy niezależne próby z dwiema kategoriami wyniku oraz stałe prawdopodobieństwo sukcesu.',
        'Poziom ufności oznacza długookresową częstość pokrycia stałego parametru przez tak obliczane przedziały.'));
  });
}
function chi2(root) {
  const [modeLabel, mode] = choice('Odmiana testu', [['ind', 'Niezależność cech'], ['fit', 'Zgodność z rozkładem']]);
  const [alphaLabel, alpha] = numeric('Poziom istotności α (%)', '5');
  const [countsLabel, counts] = dataArea('Tabela liczebności (wiersze i średniki)');
  const [observedLabel, observed] = dataArea('Obserwowane liczebności');
  const [expectedLabel, expected] = dataArea('Oczekiwane proporcje sumujące się do 1');
  const fit = el('div', { class: 'split', hidden: true }, observedLabel, expectedLabel);
  mode.addEventListener('change', () => { fit.hidden = mode.value === 'ind'; countsLabel.hidden = mode.value !== 'ind'; });
  panel(root, [modeLabel, alphaLabel, countsLabel, fit, el('p', {}, 'W teście niezależności wpisuj wyłącznie liczebności, bez nagłówków i sum. Każdy wiersz tabeli umieść w osobnym wierszu pola.')], 'Oblicz test χ²', () => {
    const a = decimal(alpha.value) / 100;
    if (!Number.isFinite(a) || a <= 0 || a >= 1) throw new Error('Poziom istotności musi być większy od 0% i mniejszy od 100%.');
    const independence = mode.value === 'ind';
    const r = independence ? chiIndependence(csv(counts.value).rows) : chiFit(sample(observed.value, 2), sample(expected.value, 2));
    const tooSmall = r.verySmall > 0 || r.small / r.categories > .2;
    const decision = tooSmall ? 'Małe liczebności oczekiwane osłabiają przybliżenie. Oceń tabelę przed wnioskowaniem.' :
      r.p <= a ? 'Przy podanym poziomie istotności odrzucono hipotezę zerową.' : 'Dane nie dają podstaw do odrzucenia hipotezy zerowej przy podanym poziomie istotności.';
    return el('div', { class: 'stack' }, stats([['Statystyka χ²', r.chi], ['Stopnie swobody', r.df], ['Wartość p', r.p === 0 ? '< 1 × 10⁻³⁰⁰' : r.p],
      ['Liczebność', r.n], ['Komórki z oczekiwanymi < 5', r.small], ...(independence ? [['V Craméra', r.v]] : [])]),
      table(r.expected[0].map((_, i) => String(i + 1)), r.expected.map(row => row.map(n => pretty(n, 4))), 'Liczebności oczekiwane'),
      method(independence ? 'Test Pearsona bez korekty ciągłości. Oczekiwanie to iloczyn sum wiersza i kolumny podzielony przez N.' :
        'Test Pearsona porównuje liczebności z proporcjami ustalonymi przed analizą. Stopnie swobody to liczba kategorii minus 1.',
        'Zakładamy niezależne obserwacje i rozłączne klasy. Kontrola przybliżenia: żadna oczekiwana liczebność poniżej 1 i najwyżej 20% komórek poniżej 5.',
        decision));
  });
}
function wykrescsv(root) {
  const input = csvControls();
  panel(root, input.elements, 'Utwórz tabelę i wykres', async () => {
    const { headers, rows } = await input.parse('table');
    if (!rows.length) throw new Error('Dodaj przynajmniej jeden wiersz danych po nagłówkach.');
    const [labelX, x] = choice('Kolumna etykiet', [['-1', 'Numer wiersza'], ...headers.map((value, i) => [i, value])]);
    const yCandidates = headers.map((value, i) => [i, value]).filter(([i]) => rows.some(row => Number.isFinite(decimal(row[i]))));
    const [labelY, y] = choice('Kolumna wartości', yCandidates);
    const [typeLabel, type] = choice('Rodzaj wykresu', [['line', 'Liniowy'], ['bar', 'Słupkowy']]);
    const graph = el('div', { class: 'stack' });
    const draw = () => {
      const at = Number(y.value);
      const selectedX = Number(x.value);
      graph.replaceChildren(plot(rows.map(row => decimal(row[at])), rows.map((row, i) => selectedX < 0 ? i + 1 : row[selectedX]), headers[at], type.value));
    };
    if (yCandidates.length) {
      for (const select of [x, y, type]) select.addEventListener('change', draw);
      draw();
    }
    const rowLimit = Math.min(100, Math.max(1, Math.floor(4000 / headers.length)));
    return el('div', { class: 'stack' },
      yCandidates.length ? el('div', { class: 'split' }, labelX, labelY, typeLabel) : el('p', {}, 'Dane nie zawierają kolumny liczbowej.'),
      graph, table(headers, rows.slice(0, rowLimit).map(row => headers.map((_, i) => row[i])), `Tabela (pokazano do ${rowLimit} z ${format(rows.length, 0)} wierszy)`),
      el('div', { class: 'actions' }, button('Pobierz pełną tabelę CSV', () =>
        download('\uFEFF' + csvText([headers, ...rows], ';', true), 'tabela.csv', 'text/csv;charset=utf-8'))));
  });
}
function oceny(root) {
  const [label, input] = dataArea('Ocena i waga w każdym wierszu');
  panel(root, [label, el('p', {}, 'Przykładowy format wiersza: 4,5; 2.')], 'Oblicz średnią ważoną', () => {
    const cells = csv(input.value, ';').rows;
    if (cells.some(row => row.length !== 2)) throw new Error('Każdy wiersz musi zawierać ocenę i wagę rozdzielone średnikiem.');
    const first = cells.map(row => decimal(row[0]));
    const second = cells.map(row => decimal(row[1]));
    if ([...first, ...second].some(v => !Number.isFinite(v) || Math.abs(v) > 1e100)) throw new Error('Wpisz poprawne liczby jako oceny i wagi.');
    const value = weighted(first, second);
    return el('div', { class: 'stack' }, stats([['Średnia ważona', value.result], ['Suma wag', value.sum]]),
      method('Każdą ocenę mnożymy przez jej udział w sumie wag, a wyniki dodajemy.',
        'Oceny muszą być na jednej skali. Waga zero pomija pozycję, a suma wag musi być dodatnia.',
        'Ocena o większej wadze wpływa silniej na średnią. Ostateczne zasady zaokrąglania zależą od regulaminu.'));
  });
}
function csvjson(root) {
  const [modeLabel, mode] = choice('Kierunek', [['to-json', 'CSV → JSON'], ['to-csv', 'JSON → CSV']]);
  const input = csvControls();
  const csvInputs = el('div', { class: 'stack' }, input.elements);
  const [jsonLabel, json] = dataArea('Wklej tablicę obiektów JSON');
  jsonLabel.hidden = true;
  const [safeLabel, safe] = field('Zabezpiecz ciągi przypominające formuły arkusza', { type: 'checkbox', checked: true });
  safeLabel.className = 'check';
  safeLabel.hidden = true;
  mode.addEventListener('change', () => {
    const toCsv = mode.value === 'to-csv';
    csvInputs.hidden = toCsv;
    jsonLabel.hidden = safeLabel.hidden = !toCsv;
  });
  panel(root, [modeLabel, csvInputs, jsonLabel, safeLabel], 'Konwertuj dane', async () => {
    if (mode.value === 'to-json') {
      const { headers, rows } = await input.parse('table');
      let length = 0;
      const output = rows.map(row => {
        const line = JSON.stringify(Object.fromEntries(headers.map((name, i) => [name, row[i] ?? ''])));
        length += line.length + 3;
        if (length > 8_000_000) throw new Error('Wynik JSON przekracza 8 mln znaków. Podziel plik wejściowy.');
        return line;
      });
      return textResult('[\n' + output.join(',\n') + '\n]', 'dane.json');
    }
    let rows;
    try { rows = JSON.parse(json.value); } catch { throw new Error('Dane nie są poprawną tablicą JSON.'); }
    if (!Array.isArray(rows) || !rows.length || rows.length > 20_000 ||
      rows.some(row => !row || Array.isArray(row) || typeof row !== 'object')) throw new Error('Podaj od 1 do 20 000 obiektów w tablicy JSON.');
    const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
    if (!headers.length || headers.length > 1500 || headers.length * rows.length > 500_000) throw new Error('Dane muszą zawierać od 1 do 1500 kolumn i najwyżej 500 000 pól.');
    const output = csvText([headers, ...rows.map(row => headers.map(key => Object.hasOwn(row, key) ? row[key] : ''))], ';', safe.checked);
    if (output.length > 8_000_000) throw new Error('Wynik CSV przekracza 8 mln znaków.');
    return textResult(output, 'dane.csv');
  });
}
export const views = { opisowa, korelacja, liczebnosc, ufnosc, chi2, wykrescsv, oceny, apa, csvjson, fiszki };
