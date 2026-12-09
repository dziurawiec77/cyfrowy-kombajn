const day = 86400_000;
export const isoDay = date => date.toISOString().slice(0, 10);
export function dateFrom(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) throw new Error('Wybierz prawidłową datę.');
  const result = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(+result) || isoDay(result) !== value) throw new Error('Wybierz prawidłową datę.');
  return result;
}
function addMonths(date, count) {
  const shifted = new Date(date);
  const targetDay = shifted.getUTCDate();
  shifted.setUTCDate(1);
  shifted.setUTCMonth(shifted.getUTCMonth() + count);
  const last = new Date(shifted);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  shifted.setUTCDate(Math.min(targetDay, last.getUTCDate()));
  return shifted;
}
export function dateDifference(from, to) {
  const start = dateFrom(from);
  const end = dateFrom(to);
  if (start > end) throw new Error('Data końcowa musi być taka sama lub późniejsza.');
  let count = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
  if (addMonths(start, count) > end) count--;
  return { years: Math.floor(count / 12), months: count % 12, days: (+end - +addMonths(start, count)) / day, total: (+end - +start) / day };
}
function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const offset = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(offset / 31) - 1, offset % 31 + 1));
}
function holidays(year) {
  const dates = ['01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-25', '12-26'];
  if (year >= 2025) dates.push('12-24');
  const feast = +easter(year);
  return new Set([...dates.map(date => year + '-' + date), ...[0, 1, 49, 60].map(offset => isoDay(new Date(feast + offset * day)))]);
}
export function businessDays(from, to, { polish = true, includeStart = true, includeEnd = true } = {}) {
  const start = dateFrom(from);
  const end = dateFrom(to);
  if (start > end) throw new Error('Data końcowa musi być taka sama lub późniejsza.');
  if (polish && (start.getUTCFullYear() < 2011 || end.getUTCFullYear() > 2099)) {
    throw new Error('Obliczanie polskich świąt obejmuje lata 2011–2099. Dla pozostałych lat wyłącz tę opcję.');
  }
  if (+end - +start > 36625 * day) throw new Error('Zakres może mieć do 100 lat.');
  let lastYear = null;
  let holidaySet = new Set();
  const totals = { working: 0, weekends: 0, holidays: 0, total: 0 };
  for (let cursor = +start + (includeStart ? 0 : day); cursor <= +end - (includeEnd ? 0 : day); cursor += day) {
    const current = new Date(cursor);
    const year = current.getUTCFullYear();
    if (polish && year !== lastYear) holidaySet = holidays(year);
    lastYear = year;
    totals.total++;
    if (current.getUTCDay() % 6 === 0) totals.weekends++;
    else if (polish && holidaySet.has(isoDay(current))) totals.holidays++;
    else totals.working++;
  }
  return totals;
}
export function clockText(milliseconds, decimalPlaces = false) {
  const value = Math.max(0, Math.floor(milliseconds));
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  return `${pad(Math.floor(value / 3600_000))}:${pad(Math.floor(value / 60_000) % 60)}:${pad(Math.floor(value / 1000) % 60)}${decimalPlaces ? ',' + pad(Math.floor(value / 10) % 100) : ''}`;
}
