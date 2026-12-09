import test from 'node:test';
import assert from 'node:assert/strict';
import { businessDays, clockText, dateDifference, dateFrom } from './time-core.js';

test('daty kalendarzowe z rokiem przestępnym i końcem miesiąca', () => {
  assert.deepEqual(dateDifference('2000-02-29', '2021-02-28'), { years: 21, months: 0, days: 0, total: 7670 });
  assert.equal(dateDifference('2026-01-31', '2026-03-01').days, 1);
  assert.throws(() => dateFrom('2023-02-29'));
  assert.throws(() => dateDifference('2027-01-01', '2026-01-01'));
});
test('polskie dni robocze i Wigilia od 2025 r.', () => {
  assert.equal(businessDays('2024-12-24', '2024-12-24').working, 1);
  assert.equal(businessDays('2025-12-24', '2025-12-24').working, 0);
  assert.equal(businessDays('2026-04-04', '2026-04-06').working, 0);
  assert.equal(businessDays('2026-06-03', '2026-06-05').working, 2);
  assert.equal(businessDays('2026-06-03', '2026-06-03', { includeEnd: false }).total, 0);
  assert.equal(businessDays('2026-06-04', '2026-06-04', { polish: false }).working, 1);
});
test('zegar pokazuje godziny bez zawijania i setne sekundy', () => {
  assert.equal(clockText(90061234, true), '25:01:01,23');
});
