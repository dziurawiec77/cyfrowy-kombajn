import { decimal } from './csv-core.js';

export function coordinate(raw, kind) {
  const max = kind === 'lat' ? 90 : 180;
  const text = raw.trim().toUpperCase().replaceAll('−', '-');
  const hemisphere = text.match(/[NSEW]$/)?.[0];
  const body = hemisphere ? text.slice(0, -1).trimEnd() : text;
  if (hemisphere && !(kind === 'lat' ? 'NS' : 'EW').includes(hemisphere)) throw new Error('Litera półkuli nie pasuje do rodzaju współrzędnej.');
  if (hemisphere && /^[+-]/.test(body)) throw new Error('Podaj znak liczby albo literę półkuli.');
  const dms = body.replace(/[°º′’'″”":]/gu, ' ').trim().split(/\s+/);
  const number = dms.map(decimal);
  if (!dms[0] || number.length > 3 || number.some(n => !Number.isFinite(n))) throw new Error('Użyj stopni dziesiętnych lub zapisu stopnie, minuty i sekundy.');
  const [degrees, minutes = 0, seconds = 0] = number;
  if ((number.length > 1 && !Number.isInteger(degrees)) || (number.length > 2 && !Number.isInteger(minutes)) ||
      minutes < 0 || minutes >= 60 || seconds < 0 || seconds >= 60) throw new Error('Minuty i sekundy muszą należeć do zakresu od 0 do poniżej 60. Ułamek zapisuj w ostatniej części.');
  const absolute = Math.abs(degrees) + minutes / 60 + seconds / 3600;
  if (absolute > max) throw new Error(`Dopuszczalny zakres wynosi od −${max} do ${max}°.`);
  return (hemisphere === 'S' || hemisphere === 'W' || body.startsWith('-')) ? -absolute : absolute;
}

export function asDms(value, kind) {
  const centiseconds = Math.round(Math.abs(value) * 360000);
  return {
    degrees: Math.floor(centiseconds / 360000),
    minutes: Math.floor(centiseconds / 6000) % 60,
    seconds: centiseconds % 6000 / 100,
    hemisphere: kind === 'lat' ? (value < 0 || Object.is(value, -0) ? 'S' : 'N') : (value < 0 || Object.is(value, -0) ? 'W' : 'E')
  };
}
export function haversine(lat1, lon1, lat2, lon2) {
  const rad = degrees => degrees * Math.PI / 180;
  const s = angle => Math.sin(rad(angle) / 2) ** 2;
  const a = s(lat2 - lat1) + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * s(lon2 - lon1);
  return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, a))));
}

export function density(population, area) {
  if (!Number.isFinite(population) || population < 0 || !Number.isFinite(area) || area <= 0) {
    throw new Error('Podaj nieujemną ludność i dodatnią powierzchnię.');
  }
  const value = population / area;
  if (!Number.isFinite(value)) throw new Error('Wynik wykracza poza zakres obliczeń.');
  return value;
}
