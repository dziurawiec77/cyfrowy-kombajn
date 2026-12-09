import test from 'node:test';
import assert from 'node:assert/strict';
import { chiFit, chiIndependence, describe, meanInterval, normalCritical, pearson, ranks, sample, sampleSize, tCritical, weighted, wilson } from './stats-core.js';
const close = (actual, expected, error = 1e-8) => assert.ok(Math.abs(actual - expected) < error, `Oczekiwano ${expected}, uzyskano ${actual}`);

test('statystyka opisowa, polskie liczby i kwartyle interpolowane', () => {
  const result = describe(sample('1,5; 2,5\n3,5; 4,5'));
  close(result.mean, 3);
  close(result.q1, 2.25);
  close(result.variance, 5 / 3);
  assert.equal(describe([7]).sd, null);
  assert.throws(() => sample('a'));
});
test('Pearson i Spearman z uwzględnieniem remisów', () => {
  close(pearson([1, 2, 3], [3, 2, 1]), -1);
  assert.deepEqual(ranks([4, 1, 1, 3]), [4, 1.5, 1.5, 3]);
  close(pearson(ranks([4, 1, 1, 3]), ranks([5, 1, 2, 3])), .9486832980505138);
  assert.throws(() => pearson([1, 1], [1, 2]));
});
test('liczebność próby i krytyczne wartości rozkładu normalnego i t', () => {
  close(normalCritical(.95), 1.959963984540054);
  close(tCritical(.95, 4), 2.7764451051977987);
  close(tCritical(.9999, 1), 6366.197671315936, 1e-5);
  assert.equal(sampleSize(.95, .05, .5, null).size, 385);
  assert.equal(sampleSize(.95, .05, .5, 1000).size, 278);
});
test('przedziały t i Wilsona', () => {
  const mean = meanInterval([1, 2, 3, 4, 5], .95);
  close(mean.low, 1.036756838522439);
  close(mean.high, 4.9632431614775605);
  const proportion = wilson(0, 10, .95);
  close(proportion.low, 0);
  close(proportion.high, .2775327998628892);
  assert.throws(() => wilson(10, 5, .95));
});
test('chi-kwadrat dla niezależności i zgodności', () => {
  const observed = chiIndependence([[10, 20], [20, 10]]);
  close(observed.chi, 6.666666666666667);
  close(observed.p, .009823274507519235);
  close(observed.v, 1 / 3);
  close(chiFit([12, 8], [.5, .5]).p, .37109336952269756);
  assert.throws(() => chiIndependence([[1, 0], [1, 0]]));
});
test('średnia ważona i walidacja wagi', () => {
  close(weighted([3, 5], [1, 2]).result, 13 / 3);
  assert.throws(() => weighted([3], [0]));
});

test('APA 7 bez uzupełniania brakującej daty i bez zgadywania publikacji', async () => {
  const { apaEntry } = await import('./study-helpers.js');
  const entry = apaEntry({ type: 'journal', authors: 'Tester, A.; Próba, E.', title: 'Próba obliczeń',
    source: 'Czasopismo testowe', volume: '4', issue: '2', pages: '1–12', link: '10.1000/test' });
  assert.equal(entry.map(x => x.value).join(''), 'Tester, A., & Próba, E. (n.d.). Próba obliczeń. Czasopismo testowe, 4(2), 1–12. https://doi.org/10.1000/test');
  assert.match(apaEntry({ type: 'website', title: 'Wpis', date: '2025-01-05', link: 'https://example.test/' }).map(x => x.value).join(''), /^Wpis\. \(2025, January 5\)/);
  assert.throws(() => apaEntry({ type: 'book', title: 'Tytuł' }));
});
