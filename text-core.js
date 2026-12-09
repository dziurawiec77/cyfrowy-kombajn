const wordSegmenter = new Intl.Segmenter('pl', { granularity: 'word' });
const sentenceSegmenter = new Intl.Segmenter('pl', { granularity: 'sentence' });
const letterSegmenter = new Intl.Segmenter('pl', { granularity: 'grapheme' });
export const lines = value => value.split(/\r\n|\n|\r/);

export function count(text) {
  return {
    'Słowa': [...wordSegmenter.segment(text)].filter(x => x.isWordLike).length,
    'Znaki ze spacjami': [...letterSegmenter.segment(text)].length,
    'Znaki bez białych znaków': [...letterSegmenter.segment(text)].filter(x => !/^\s+$/u.test(x.segment)).length,
    'Zdania': [...sentenceSegmenter.segment(text)].filter(x => /[\p{L}\p{N}]/u.test(x.segment)).length,
    'Wiersze': text ? lines(text).length : 0,
    'Akapity': text.trim() ? text.trim().split(/(?:\r?\n)[ \t]*(?:\r?\n)/).filter(x => x.trim()).length : 0
  };
}

export function changeCase(text, mode) {
  if (mode === 'upper') return text.toLocaleUpperCase('pl');
  if (mode === 'lower') return text.toLocaleLowerCase('pl');
  if (mode === 'title') return [...wordSegmenter.segment(text)].map(({ segment, isWordLike }) =>
    isWordLike ? firstUpper(segment.toLocaleLowerCase('pl')) : segment).join('');
  return [...sentenceSegmenter.segment(text)].map(({ segment }) =>
    firstUpper(segment.toLocaleLowerCase('pl'))).join('');
}
function firstUpper(value) {
  return value.replace(/\p{L}/u, letter => letter.toLocaleUpperCase('pl'));
}
export function clean(text, { spaces, empty, duplicates, repeated }) {
  let chunks = lines(text).map(line => spaces ? line.replace(/[^\S\r\n]+/gu, ' ').trim() : line);
  if (repeated) chunks = chunks.map(line => line.replace(/(^|[^\p{L}\p{N}_])(\p{L}[\p{L}\p{M}]*)(?:[ \t]+\2)+(?![\p{L}\p{M}\p{N}_])/giu, '$1$2'));
  if (empty) chunks = chunks.filter(line => line.trim());
  if (duplicates) chunks = [...new Set(chunks)];
  return chunks.join('\n');
}
export function sortLines(text, numeric, descending) {
  const collator = new Intl.Collator('pl', { numeric, sensitivity: 'variant' });
  const chunks = lines(text);
  const trailing = chunks.length > 1 && chunks.at(-1) === '' ? chunks.pop() : null;
  chunks.sort((a, b) => (descending ? -1 : 1) * collator.compare(a, b));
  if (trailing !== null) chunks.push(trailing);
  return chunks.join('\n');
}
export function compare(before, after) {
  const a = before ? lines(before) : [];
  const b = after ? lines(after) : [];
  if (a.length + b.length > 3500 || a.length * b.length > 2_500_000) {
    throw new Error('Porównaj mniejsze fragmenty. Limit wynosi 3500 wierszy łącznie i 2,5 mln par wierszy.');
  }
  const stride = b.length + 1;
  const dp = new Uint16Array((a.length + 1) * stride);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const k = i * stride + j;
      dp[k] = a[i] === b[j] ? dp[k + stride + 1] + 1 : Math.max(dp[k + stride], dp[k + 1]);
    }
  }
  const result = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) result.push(['=', a[i++], ++j]);
    else if (j === b.length || (i < a.length && dp[(i + 1) * stride + j] >= dp[i * stride + j + 1])) {
      result.push(['−', a[i++]]);
    } else result.push(['+', b[j++]]);
  }
  return result;
}
export function replaceLiteral(text, search, replacement, matchCase) {
  if (!search) throw new Error('Wpisz szukany tekst.');
  const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), matchCase ? 'gu' : 'giu');
  let matches = 0;
  const value = text.replace(pattern, () => {
    matches++;
    return replacement;
  });
  return { value, matches };
}
