import { area, button, choice, download, el, field, panel, report, table, textResult, toggle, workerCall } from './ui.js';
import { changeCase, clean, count, replaceLiteral, sortLines } from './text-core.js';

function source(label = 'Tekst', rows) {
  const [field, input] = area(label, '', rows);
  input.maxLength = 200_000;
  return [field, input];
}

function licznik(root) {
  const [label, input] = source();
  panel(root, [label], 'Policz', () => table(['Miara', 'Liczba'], Object.entries(count(input.value)).map(([k, v]) => [k, String(v)])));
}
function litery(root) {
  const [label, input] = source();
  const [modeLabel, mode] = choice('Sposób zapisu', [
    ['lower', 'małe litery'], ['upper', 'WIELKIE LITERY'], ['title', 'Zapis Tytułowy'], ['sentence', 'Jak w zdaniu']
  ]);
  panel(root, [label, modeLabel], 'Zmień zapis', () => textResult(changeCase(input.value, mode.value)));
}
function porzadki(root) {
  const [label, input] = source();
  const [spaces, s] = toggle('Uporządkuj odstępy i przytnij wiersze', true);
  const [empty, e] = toggle('Usuń puste wiersze');
  const [duplicate, d] = toggle('Usuń powtórzone wiersze');
  const [repeat, r] = toggle('Usuń sąsiadujące powtórzenia słów');
  panel(root, [label, spaces, empty, duplicate, repeat], 'Uporządkuj', () =>
    textResult(clean(input.value, { spaces: s.checked, empty: e.checked, duplicates: d.checked, repeated: r.checked })));
}
function sortowanie(root) {
  const [label, input] = source();
  const [direction, directionInput] = choice('Kolejność', [['asc', 'Rosnąca'], ['desc', 'Malejąca']]);
  const [numbers, numberInput] = toggle('Sortuj ciągi cyfr według wartości liczbowej', true);
  panel(root, [label, direction, numbers], 'Sortuj', () =>
    textResult(sortLines(input.value, numberInput.checked, directionInput.value === 'desc')));
}
function roznice(root) {
  const [beforeLabel, before] = source('Pierwsza wersja');
  const [afterLabel, after] = source('Druga wersja');
  panel(root, [el('div', { class: 'split' }, beforeLabel, afterLabel)], 'Porównaj', async () => {
    const diff = await workerCall(new URL('./diff-worker.js', import.meta.url), { before: before.value, after: after.value });
    const plus = diff.filter(([mark]) => mark === '+').length;
    const minus = diff.filter(([mark]) => mark === '−').length;
    return el('div', { class: 'stack' }, el('p', {}, `Dodane wiersze: ${plus}. Usunięte wiersze: ${minus}.`),
      el('ol', { class: 'diff', 'aria-label': 'Różnice między tekstami' }, diff.map(([mark, line]) =>
        el('li', { class: mark === '+' ? 'added' : mark === '−' ? 'removed' : '' }, `${mark} ${line}`))));
  });
}
function notatnik(root, context) {
  const [label, input] = area('Twoja notatka', context.data().note, 14);
  input.maxLength = 200_000;
  const status = report('Zmiany zapisują się podczas pisania.');
  input.addEventListener('input', () => {
    try {
      context.save({ note: input.value });
      status.textContent = 'Zapisano na tym urządzeniu.';
    } catch {
      status.textContent = 'Brakuje miejsca w pamięci przeglądarki. Pobierz notatkę jako plik.';
    }
  });
  root.append(label, el('div', { class: 'actions' }, button('Pobierz notatkę', () => download(input.value, 'notatka.txt'))), status);
}

function markdown(root) {
  const [label, input] = source('Tekst Markdown', 10);
  panel(root, [label], 'Konwertuj i pokaż', async () => {
    const [{ marked }, { default: DOMPurify }] = await Promise.all([
      import('./vendor-marked.mjs'), import('./vendor-purify.mjs')
    ]);
    const rendered = DOMPurify.sanitize(marked.parse(input.value), {
      USE_PROFILES: { html: true }, FORBID_TAGS: ['img', 'style', 'form', 'input', 'button', 'video', 'audio', 'source', 'iframe'],
      FORBID_ATTR: ['style', 'srcset', 'ping', 'poster', 'target']
    });
    const preview = el('iframe', { title: 'Podgląd dokumentu Markdown', sandbox: '', class: 'markdown-preview' });
    preview.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'">${rendered}`;
    const html = rendered;
    return el('div', { class: 'stack' }, preview, textResult(html, 'dokument.html'));
  });
}

function zamiana(root) {
  const [label, input] = source();
  const [searchLabel, search] = field('Szukany tekst', { maxlength: 1000 });
  const [replaceLabel, replacement] = field('Zamień na', { maxlength: 1000 });
  const [caseLabel, matchCase] = toggle('Uwzględnij wielkość liter');
  panel(root, [label, el('div', { class: 'split' }, searchLabel, replaceLabel), caseLabel], 'Znajdź i zamień', () => {
    if (input.value.length * Math.max(1, replacement.value.length / Math.max(1, search.value.length)) > 2_000_000) {
      throw new Error('Wynik może być zbyt długi. Skróć tekst albo tekst zastępujący.');
    }
    const result = replaceLiteral(input.value, search.value, replacement.value, matchCase.checked);
    return el('div', { class: 'stack' }, el('p', {}, `Liczba dopasowań: ${result.matches}.`), textResult(result.value));
  });
}
export const views = { licznik, litery, porzadki, sortowanie, roznice, notatnik, markdown, zamiana };
