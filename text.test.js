import test from 'node:test';
import assert from 'node:assert/strict';
import { changeCase, clean, compare, count, replaceLiteral, sortLines } from './text-core.js';
import { importData, validateData } from './store.js';

test('licznik uwzględnia polszczyznę, emoji i puste wejście', () => {
  const result = count('Żółć! 👩‍💻\n\nTo działa.');
  assert.equal(result.Słowa, 3);
  assert.equal(result.Zdania, 2);
  assert.equal(result.Akapity, 2);
  assert.equal(result['Znaki ze spacjami'], 19);
  assert.equal(count('').Wiersze, 0);
});
test('wielkość liter uwzględnia polskie znaki i granice zdań', () => {
  assert.equal(changeCase('ŁÓDŹ ŚPI', 'lower'), 'łódź śpi');
  assert.equal(changeCase('żółć i ja', 'upper'), 'ŻÓŁĆ I JA');
  assert.equal(changeCase('ŁÓDŹ śpi', 'title'), 'Łódź Śpi');
  assert.equal(changeCase('ąę. KTO?', 'sentence'), 'Ąę. Kto?');
});
test('porządki rozpoznają CRLF, odstępy, powtórzenia i puste wiersze', () => {
  assert.equal(clean('  Żółć   żółć \r\n\r\n Żółć ', { spaces: true, empty: true, duplicates: true, repeated: true }), 'Żółć');
});
test('sortowanie naturalne, kierunek malejący i końcowy LF', () => {
  assert.equal(sortLines('Zo 20\nZo 2\nŁódź\n', true, true), 'Zo 20\nZo 2\nŁódź\n');
});
test('diff rozpoznaje dodanie, usunięcie, równość i limit', () => {
  assert.deepEqual(compare('a\nb', 'a\nc').map(entry => entry.slice(0, 2)), [['=', 'a'], ['−', 'b'], ['+', 'c']]);
  assert.deepEqual(compare('', 'abc'), [['+', 'abc']]);
  assert.throws(() => compare('a\n'.repeat(1600), 'b\n'.repeat(1600)), /Limit/);
});
test('zamiana jest dosłowna, również dla znaków specjalnych', () => {
  assert.deepEqual(replaceLiteral('A+B a+b', 'a+b', '$&', false), { value: '$& $&', matches: 2 });
  assert.throws(() => replaceLiteral('a', '', 'c', false), /Wpisz/);
});
test('walidacja kopii danych obejmuje notatki oraz granice typów', () => {
  assert.equal(importData('{"format":"cyfrowy-kombajn","version":1,"data":{"note":"żółć"}}').note, 'żółć');
  assert.throws(() => importData('{"version":2}'));
  assert.throws(() => validateData({ tasks: [{ text: 'a', done: 'true' }] }));
  assert.throws(() => validateData({ note: 12 }));
});
