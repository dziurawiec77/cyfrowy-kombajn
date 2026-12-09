import { choice, el, field, format, panel, table } from './ui.js';
import { decimal } from './csv-core.js';
import { asDms, coordinate, density, haversine } from './geo-core.js';

const number = (value, fraction = 2) => value === null ? 'Brak danych' : format(value, fraction);
let catalog;
let flags;
async function localData(path) {
  const file = await fetch(new URL(path, import.meta.url));
  if (!file.ok) throw new Error('Nie udało się odczytać lokalnego zbioru danych.');
  return file.json();
}
async function countries() {
  try {
    catalog ??= localData('./countries-data.json').then(data => data.sort((a, b) => a.name.localeCompare(b.name, 'pl')));
    return await catalog;
  } catch (error) {
    catalog = null;
    throw error;
  }
}
function sources(withFlags = false) {
  return el('details', {}, el('summary', {}, 'Źródła i definicje'),
    el('div', { class: 'stack sources' },
      el('p', {}, 'Katalog zawiera państwa i terytoria. Statusy oraz kody odpowiadają stanowi zbioru pobranego 9 grudnia 2026 r. XK, XKX to kody użytkowe Kosowa. Wybrane nazwy stolic podano po polsku według wykazu KSNG. Pozostałe zachowują zapis źródłowy.'),
      el('a', { href: 'https://github.com/mledoze/countries/tree/5d15c0ff8c87ef2f1f8e944093522d4b2de2dd5b' }, 'Countries (mledoze), ODbL 1.0'),
      withFlags ? el('div', { class: 'stack' }, el('a', { href: 'https://github.com/lipis/flag-icons/tree/v7.5.0' }, 'Flagi: flag-icons 7.5.0, MIT'),
        el('a', { href: 'https://www.gov.pl/web/ksng/Urzedowy-wykaz-nazw-panstw-i-terytoriow-niesamodzielnych' }, 'KSNG: urzędowy wykaz nazw, wyd. VIII, 2025')) :
        el('div', { class: 'stack' }, el('p', {}, 'Bank Światowy, WDI, rok odniesienia 2024, zbiór zaktualizowany 11 listopada 2026 r. Ludność oznacza szacunek populacji faktycznie zamieszkującej dany obszar w połowie roku. Powierzchnia całkowita obejmuje śródlądowe akweny i część wód przybrzeżnych. Brakująca wartość pozostaje pusta.'),
          el('a', { href: 'https://data.worldbank.org/indicator/SP.POP.TOTL' }, 'Bank Światowy: ludność ogółem'),
          el('a', { href: 'https://data.worldbank.org/indicator/AG.SRF.TOTL.K2' }, 'Bank Światowy / FAO: powierzchnia całkowita'))));
}
function selectCountry(label, data, code) {
  const [container, input] = choice(label, data.map(record => [record.alpha2, `${record.name} (${record.alpha2})`]));
  input.value = code;
  return [container, input];
}
function loadView(root, run) {
  const message = el('p', { role: 'status' }, 'Ładowanie lokalnego zbioru…');
  root.append(message);
  countries().then(data => { message.remove(); run(data); }).catch(error => { message.textContent = error.message; });
}
function panstwa(root) {
  loadView(root, data => {
    const [a, first] = selectCountry('Pierwsze państwo lub terytorium', data, 'PL');
    const [b, second] = selectCountry('Drugie państwo lub terytorium', data, 'DE');
    const lookup = new Map(data.map(record => [record.alpha2, record]));
    panel(root, [el('div', { class: 'split' }, a, b), sources()], 'Porównaj', () => {
      const pair = [lookup.get(first.value), lookup.get(second.value)];
      return table(['Miara (2024)', ...pair.map(r => r.name)], [
        ['Powierzchnia całkowita (km²)', ...pair.map(r => number(r.area, 1))],
        ['Ludność', ...pair.map(r => number(r.population, 0))],
        ['Gęstość (os./km² powierzchni całkowitej)', ...pair.map(r => !r.area || r.population === null ? 'Brak danych' : number(density(r.population, r.area)))]
      ]);
    });
  });
}
function flagi(root) {
  loadView(root, data => {
    const [filterLabel, filter] = field('Szukaj nazwy, stolicy lub kodu', { type: 'search', placeholder: 'np. Portugalia lub PT' });
    const [selectLabel, select] = selectCountry('Państwo lub terytorium', data, 'PL');
    const lookup = new Map(data.map(record => [record.alpha2, record]));
    const normal = raw => raw.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l');
    const build = term => data.filter(record =>
      normal([record.name, record.alternate, record.alpha2, record.alpha3, record.numeric, ...record.capital].join(' ')).includes(term));
    filter.addEventListener('input', () => {
      const old = select.value;
      const found = build(normal(filter.value.trim()));
      select.replaceChildren(...found.map(r => el('option', { value: r.alpha2 }, `${r.name} (${r.alpha2})`)));
      if (found.some(x => x.alpha2 === old)) select.value = old;
    });
    panel(root, [filterLabel, selectLabel, sources(true)], 'Pokaż dane kraju', async () => {
      const record = lookup.get(select.value);
      if (!record) throw new Error('Brak pasujących państw lub terytoriów.');
      try { flags ??= localData('./flags-data.json'); await flags; }
      catch (error) { flags = null; throw error; }
      const flag = (await flags)[record.alpha2];
      const pick = (items) => items.join(', ') || 'Brak danych';
      return el('div', { class: 'stack' },
        flag && el('img', { class: 'country-flag', src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flag), alt: `Flaga: ${record.name}`, width: 144, height: 108 }),
        table(['Pole', 'Wartość'], [
          ['Nazwa', record.name], ['Stolica / ośrodek administracyjny', pick(record.capital)],
          ['Kod 2-literowy', record.alpha2], ['Kod 3-literowy', record.alpha3], ['Kod numeryczny', record.numeric ?? 'Brak danych'],
          ['Krajowe domeny', pick(record.tld)], ['Kody telefoniczne', pick(record.phone)]
        ]));
    });
  });
}
function coordinates(a, b) {
  const [la, latitude] = field(a, { inputmode: 'decimal', placeholder: '52,2297', maxlength: 60 });
  const [lb, longitude] = field(b, { inputmode: 'decimal', placeholder: '21° 00′ 43″ E', maxlength: 60 });
  return [el('div', { class: 'split' }, la, lb), () => [coordinate(latitude.value, 'lat'), coordinate(longitude.value, 'lon')]];
}
function odleglosc(root) {
  const [a, first] = coordinates('Szerokość punktu A', 'Długość punktu A');
  const [b, second] = coordinates('Szerokość punktu B', 'Długość punktu B');
  panel(root, [a, b], 'Oblicz odległość', () => {
    const km = haversine(...first(), ...second());
    return el('div', { class: 'stack' }, table(['Jednostka', 'Odległość'], [['Kilometry', format(km, 3)], ['Mile lądowe', format(km / 1.609344, 3)], ['Mile morskie', format(km / 1.852, 3)]]),
      el('p', {}, 'Odległość po łuku kuli, wzór haversine, promień 6371,0088 km. Wysokość i model elipsoidalny są pominięte. Wynik może różnić się od długości trasy.'));
  });
}
function wspolrzedne(root) {
  const [fields, values] = coordinates('Szerokość geograficzna', 'Długość geograficzna');
  panel(root, [fields, el('p', {}, 'Wpisz stopnie dziesiętne, np. 52,2297, lub stopnie, minuty i sekundy, np. 52° 13′ 47″ N.')], 'Przelicz współrzędne', () =>
    table(['Współrzędna', 'Stopnie dziesiętne', 'Stopnie, minuty, sekundy'], values().map((angle, i) => {
      const { degrees, minutes, seconds, hemisphere } = asDms(angle, i ? 'lon' : 'lat');
      return [i ? 'Długość' : 'Szerokość', format(angle, 9) + '°', `${degrees}° ${minutes}′ ${format(seconds, 2)}″ ${hemisphere}`];
    })));
}
function gestosc(root) {
  const [a, population] = field('Liczba ludności', { inputmode: 'decimal' });
  const [b, area] = field('Powierzchnia w km²', { inputmode: 'decimal' });
  panel(root, [el('div', { class: 'split' }, a, b), el('p', {}, 'Użyj ludności i powierzchni tego samego obszaru. Wynik zależy od tego, czy wpiszesz powierzchnię całkowitą, czy sam ląd.')], 'Oblicz gęstość', () =>
    el('div', { class: 'stack' }, el('strong', {}, `Gęstość: ${format(density(decimal(population.value), decimal(area.value)), 6)} os./km².`),
      el('p', {}, 'Wzór: liczba mieszkańców podzielona przez powierzchnię w km².')));
}
export const views = { panstwa, flagi, odleglosc, wspolrzedne, gestosc };
