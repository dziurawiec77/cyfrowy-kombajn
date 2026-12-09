import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asDms, coordinate, density, haversine } from './geo-core.js';

test('DMS, stopnie dziesiętne, granice i zachowanie półkuli', () => {
  assert.ok(Math.abs(coordinate('52° 13′ 48″ N', 'lat') - 52.23) < 1e-10);
  assert.equal(coordinate('20:30:00 W', 'lon'), -20.5);
  assert.equal(coordinate('0,5', 'lat'), .5);
  assert.deepEqual(asDms(179.9999999, 'lon'), { degrees: 180, minutes: 0, seconds: 0, hemisphere: 'E' });
  assert.throws(() => coordinate('90 0 1 N', 'lat'));
  assert.throws(() => coordinate('52 E', 'lat'));
  assert.throws(() => coordinate('52 60 N', 'lat'));
});
test('odległość zerowa, równik i połowa obwodu', () => {
  assert.equal(haversine(52, 21, 52, 21), 0);
  assert.ok(Math.abs(haversine(0, 0, 0, 1) - 111.195) < .001);
  assert.ok(Math.abs(haversine(0, 0, 0, 180) - 20015.114) < .001);
  assert.equal(density(600, 2), 300);
  assert.throws(() => density(5, 0));
});
test('katalog zawiera dane referencyjne Polski, a flaga jest lokalna', () => {
  const data = JSON.parse(readFileSync(new URL('./countries-data.json', import.meta.url), 'utf8'));
  const flags = JSON.parse(readFileSync(new URL('./flags-data.json', import.meta.url), 'utf8'));
  assert.equal(data.length, 250);
  const poland = data.find(record => record.alpha2 === 'PL');
  assert.equal(poland.alpha3, 'POL');
  assert.equal(poland.numeric, '616');
  assert.ok(poland.population > 35_000_000 && poland.population < 40_000_000);
  assert.ok(poland.area > 300_000 && poland.area < 330_000);
  assert.match(flags.PL, /^<svg/);
});
