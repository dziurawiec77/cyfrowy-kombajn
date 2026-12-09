import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { archivePath, inspectZip, readZipEntry, writeZip } from './zip-core.js';
import { sha256 } from './vendor-noble-sha2.mjs';
import { parsePages } from './pdf-core.js';

test('wybór i kolejność stron PDF, zakresy malejące i walidacja', () => {
  assert.deepEqual(parsePages('3-1; 7', 7), [2, 1, 0, 6]);
  assert.deepEqual(parsePages('', 3), [0, 1, 2]);
  assert.throws(() => parsePages('1; 1', 3));
  assert.throws(() => parsePages('2; 4', 3));
  assert.throws(() => parsePages('', 99, { limit: 3 }));
});
test('ZIP i rozpakowanie zgodne ze wzorcem, nazwy UTF-8 i CRC', async () => {
  for (const compress of [true, false]) {
    const text = 'Zażółć gęślą jaźń'.repeat(50);
    const zip = await writeZip([{ name: 'dane/próba.txt', file: new Blob([text]) }], compress);
    const [entry] = await inspectZip(zip);
    assert.equal(entry.name, 'dane/próba.txt');
    assert.equal(await (await readZipEntry(zip, entry)).text(), text);
    const modifiedEntry = { ...entry, crc: 0 };
    await assert.rejects(() => readZipEntry(zip, modifiedEntry), /Suma kontrolna/);
  }
});
test('ZIP blokuje traversal, nazwy Windows, powtórzenia i błędy struktury', async () => {
  for (const name of ['../test', '/etc/test', 'C:/test', 'foo\\.\\bar', 'a/con.txt', 'a./b']) assert.throws(() => archivePath(name));
  await assert.rejects(writeZip([{ name: 'a', file: new Blob([]) }, { name: 'a/b', file: new Blob([]) }]));
  await assert.rejects(writeZip([{ name: 'Test', file: new Blob([]) }, { name: 'test', file: new Blob([]) }]));
  await assert.rejects(inspectZip(new Blob(['Not a zip file, at all!'])));
});
test('strumieniowy SHA-256 jest zgodny z Node i znaną sumą abc', () => {
  const hash = sha256.create();
  for (const a of ['a','b','c']) hash.update(new TextEncoder().encode(a));
  assert.equal(Buffer.from(hash.digest()).toString('hex'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const input = new Uint8Array(110000).fill(117);
  assert.equal(Buffer.from(sha256(input)).toString('hex'), createHash('sha256').update(input).digest('hex'));
});
