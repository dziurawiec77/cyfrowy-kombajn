import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, downloadTime, fromBase64, radix, subnet, toBase64 } from './it-core.js';
import { csv, csvText, decimal, summarize } from './csv-core.js';

test('UTF-8 Base64, polskie znaki i wadliwe kodowanie', () => {
  assert.equal(fromBase64(toBase64('Żółć 👩‍💻')), 'Żółć 👩‍💻');
  assert.throws(() => fromBase64('!!!!'));
});
test('adresy IPv4 obejmują pełny zakres i małe bloki', () => {
  assert.equal(subnet('192.168.1.73/26').start, '192.168.1.64');
  assert.equal(subnet('192.168.1.73/26').end, '192.168.1.127');
  assert.equal(subnet('255.255.255.255/0').hosts, 4294967294);
  assert.equal(subnet('214.0.0.1/31').hosts, 2);
  assert.equal(subnet('1.2.3.4/32').first, '1.2.3.4');
  assert.throws(() => subnet('4.256.0.0/33'));
});
test('systemy liczbowe zachowują dokładność BigInt', () => {
  assert.equal(radix('-0xFFFFFFFFFFFFFFFF', 16), -18446744073709551615n);
  assert.throws(() => radix('102', 2));
});
test('czas transferu, jednostki bitowe i polski separator', () => {
  assert.equal(downloadTime('1', 'GB', '100', 'Mb/s', '0'), 80);
  assert.equal(downloadTime('1,5', 'MiB', '1', 'MiB/s', '0'), 1.5);
  assert.throws(() => downloadTime('1', 'GB', '0', 'Mb/s', '0'));
});
test('projekt katalogów i walidacja ścieżek', () => {
  assert.equal(buildTree('src/main.js\nassets/').display, '├── src/\n│   └── main.js\n└── assets/');
  assert.throws(() => buildTree('abc\nabc/def'));
  assert.throws(() => buildTree('../plik'));
});
test('CSV, polska liczba, pola cytowane, TSV i formuły arkuszy', () => {
  const text = '\uFEFFsep=;\r\nDate;Value\r\n"2026-01-01\n11:01";"2,25"';
  assert.deepEqual(csv(text).rows, [['Date', 'Value'], ['2026-01-01\n11:01', '2,25']]);
  assert.equal(csv('A\tB\n1\t2').separator, '\t');
  assert.equal(decimal('2\u00a0000,25'), 2000.25);
  assert.deepEqual(summarize([3, NaN, 9]), { min: 3, max: 9, average: 6, n: 2 });
  assert.equal(csvText([['=10+12', '-1', 'a;b']], ';', true), "'=10+12;-1;\"a;b\"");
  assert.throws(() => csv('A;B\n"x;2'));
});
