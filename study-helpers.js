import { area, button, choice, download, el, field, panel, report } from './ui.js';
import { validateData } from './store.js';

export function apaEntry(data) {
  const clean = key => String(data[key] ?? '').trim();
  const type = clean('type');
  const rawAuthors = clean('authors').split(';').map(x => x.trim()).filter(Boolean);
  if (rawAuthors.length > 200) throw new Error('Wpisz maksymalnie 200 autorów.');
  const authors = rawAuthors.length > 20 ? [...rawAuthors.slice(0, 19), '…', rawAuthors.at(-1)].join(', ').replace('…, ', '… ') :
    rawAuthors.length > 1 ? rawAuthors.slice(0, -1).join(', ') + ', & ' + rawAuthors.at(-1) : rawAuthors[0];
  const title = clean('title');
  if (!title) throw new Error('Wpisz tytuł publikacji.');
  let date = clean('date') || 'n.d.';
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && type === 'website') {
    const dateObject = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(+dateObject) || dateObject.toISOString().slice(0, 10) !== date) throw new Error('Podaj poprawną datę.');
    date = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(dateObject);
    date = date.replace(/^(.*), (\d{4})$/, '$2, $1');
  } else if (date !== 'n.d.' && !/^\d{4}$/.test(date)) throw new Error('Podaj rok albo pełną datę RRRR-MM-DD dla strony WWW.');
  const source = clean('source');
  if (type !== 'website' && !source) throw new Error(type === 'book' ? 'Wpisz nazwę wydawcy.' : 'Wpisz nazwę czasopisma.');
  const edition = clean('edition');
  const volume = clean('volume');
  const issue = clean('issue');
  const pages = clean('pages');
  let link = clean('link');
  if (/^(?:doi:\s*)?10\.\d{4,9}\//i.test(link)) link = 'https://doi.org/' + link.replace(/^doi:\s*/i, '');
  if (link) {
    let url;
    try { url = new URL(link); } catch { throw new Error('Wpisz poprawny adres WWW lub DOI.'); }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Wpisz adres HTTP, HTTPS lub DOI bez danych uwierzytelniających.');
  } else if (type === 'website') throw new Error('Wpisz adres strony WWW.');
  const parts = [];
  const add = (value, italics = false) => { if (value) parts.push({ value, italics }); };
  const ended = value => /[.!?]$/.test(value) ? value : value + '.';
  const datePiece = `(${date}). `;
  if (authors) { add(ended(authors) + ' ' + datePiece); }
  if (type === 'journal') {
    add(ended(title) + (authors ? ' ' : ' ' + datePiece));
    add(source, true);
    if (volume) { add(', '); add(volume, true); }
    if (issue) add(`(${issue})`);
    if (pages) add(', ' + pages);
    add('.');
  } else {
    add(title, true);
    if (type === 'book' && edition) add(` (${edition})`);
    add(/[.!?]$/.test(title) && !(type === 'book' && edition) ? ' ' : '. ');
    if (!authors) add(datePiece);
    if (source && (type !== 'website' || source.toLowerCase() !== authors?.toLowerCase())) add(ended(source));
  }
  if (link) add((parts.at(-1)?.value.endsWith(' ') ? '' : ' ') + link);
  return parts;
}
function markdown(parts) {
  return parts.map(({ value, italics }) => italics ? '*' + value.replaceAll('*', '\\*') + '*' : value).join('').trim();
}
export function apa(root) {
  const [typeLabel, type] = choice('Typ źródła', [['book', 'Książka'], ['journal', 'Artykuł w czasopiśmie'], ['website', 'Strona internetowa']]);
  const [authorsLabel, authors] = field('Autorzy w zapisie APA (rozdziel średnikiem)', { maxlength: 5000, placeholder: 'Nazwisko, A.; Nazwisko, B.' });
  const [titleLabel, title] = field('Tytuł źródła', { maxlength: 1500 });
  const [dateLabel, date] = field('Rok lub data publikacji', { maxlength: 10, placeholder: '2026 lub RRRR-MM-DD' });
  const [sourceLabel, source] = field('Wydawca / czasopismo / nazwa serwisu', { maxlength: 1200 });
  const [editionLabel, edition] = field('Oznaczenie wydania książki', { maxlength: 100, placeholder: 'np. 2nd ed.' });
  const [volumeLabel, volume] = field('Tom', { maxlength: 50 });
  const [issueLabel, issue] = field('Numer zeszytu', { maxlength: 50 });
  const [pagesLabel, pages] = field('Strony lub numer artykułu', { maxlength: 80, placeholder: '15–28' });
  const [linkLabel, link] = field('DOI lub adres URL', { maxlength: 2000 });
  const issueFields = el('div', { class: 'split', hidden: true }, volumeLabel, issueLabel, pagesLabel);
  type.addEventListener('change', () => { editionLabel.hidden = type.value !== 'book'; issueFields.hidden = type.value !== 'journal'; });
  const entries = [];
  panel(root, [typeLabel, authorsLabel, titleLabel, el('div', { class: 'split' }, dateLabel, sourceLabel), editionLabel, issueFields, linkLabel,
    el('p', {}, 'Wpisz sprawdzone dane z publikacji. Pusty autor przenosi tytuł na początek. Brak daty oznacza „n.d.”. Wielkość liter, kolejność i inicjały autorów przepisz zgodnie z APA 7.'),
    el('a', { href: 'https://apastyle.apa.org/style-grammar-guidelines/references/examples' }, 'Wzory bibliografii APA Style')], 'Dodaj do bibliografii', () => {
    if (entries.length >= 100) throw new Error('Bibliografia może zawierać do 100 pozycji.');
    const parts = apaEntry({ type: type.value, authors: authors.value, title: title.value, date: date.value, source: source.value,
      edition: edition.value, volume: volume.value, issue: issue.value, pages: pages.value, link: link.value });
    entries.push(parts);
    return render();
  });
  const bibliography = el('div', { class: 'stack bibliography' });
  function render() {
    bibliography.replaceChildren();
    if (!entries.length) return bibliography;
    const sorted = entries.toSorted((a, b) => a[0].value.localeCompare(b[0].value, 'pl'));
    const output = el('ol', {}, sorted.map(parts => {
      const row = el('li', {}, parts.map(part => part.italics ? el('i', {}, part.value) : part.value));
      row.append(button('Usuń pozycję', () => { entries.splice(entries.indexOf(parts), 1); render(); }));
      return row;
    }));
    bibliography.append(el('h2', {}, 'Bibliografia'), output, el('div', { class: 'actions' },
      button('Pobierz jako Markdown', () => download(sorted.map(markdown).join('\n\n'), 'bibliografia-apa7.md')),
      button('Pobierz jako TXT', () => download(sorted.map(parts => parts.map(p => p.value).join('').trim()).join('\n\n'), 'bibliografia-apa7.txt'))));
    return bibliography;
  }
}

export function fiszki(root, context) {
  const [setLabel, setName] = field('Nazwa zestawu', { maxlength: 120 });
  const [selectLabel, select] = choice('Twój zestaw', [['', 'Wybierz zestaw']]);
  const [frontLabel, front] = area('Przód fiszki', '', 3);
  const [backLabel, back] = area('Tył fiszki', '', 3);
  front.maxLength = back.maxLength = 2000;
  const [importLabel, input] = field('Import zestawów (.json)', { type: 'file', accept: '.json,application/json' });
  const status = report();
  const deck = el('div', { class: 'stack' });
  let active = '';
  let index = 0;
  let flipped = false;
  function persist(sets) {
    context.save({ cards: sets });
    render();
  }
  function display(set) {
    deck.replaceChildren();
    if (!set) { deck.append(el('p', {}, 'Dodaj zestaw lub zaimportuj gotowy plik.')); return; }
    if (!set.items.length) { deck.append(el('p', {}, 'Zestaw jest pusty. Wpisz przód i tył pierwszej fiszki.')); return; }
    index = Math.min(index, set.items.length - 1);
    const card = set.items[index];
    const face = el('div', { class: 'flashcard' }, el('p', {}, flipped ? 'Tył' : 'Przód'),
      el('strong', {}, flipped ? card.back : card.front));
    const turn = () => { flipped = !flipped; display(set); deck.querySelector('[data-flip]').focus(); };
    deck.append(el('p', { role: 'status' }, `Fiszka ${index + 1} z ${set.items.length}`), face,
      el('div', { class: 'actions' },
        button('Poprzednia', () => { index = (index - 1 + set.items.length) % set.items.length; flipped = false; display(set); deck.querySelector('[data-prev]').focus(); }, 'button secondary', { 'data-prev': '' }),
        button('Odwróć', turn, 'button primary', { 'data-flip': '' }),
        button('Następna', () => { index = (index + 1) % set.items.length; flipped = false; display(set); deck.querySelector('[data-next]').focus(); }, 'button secondary', { 'data-next': '' }),
        button('Usuń bieżącą fiszkę', () => {
          try {
            persist(context.data().cards.map(item => item.name === active ? { ...item, items: item.items.filter((_, n) => n !== index) } : item));
            status.textContent = 'Usunięto fiszkę.';
          } catch (error) { status.textContent = error.message; }
        })));
  }
  function render() {
    const sets = context.data().cards;
    if (!sets.some(set => set.name === active)) active = sets[0]?.name ?? '';
    select.replaceChildren(el('option', { value: '' }, 'Wybierz zestaw'), ...sets.map(set => el('option', { value: set.name }, set.name)));
    select.value = active;
    display(sets.find(set => set.name === active));
  }
  select.addEventListener('change', () => { active = select.value; index = 0; flipped = false; render(); });
  const create = button('Utwórz zestaw', () => {
    try {
      const name = setName.value.trim();
      const sets = context.data().cards;
      if (!name || sets.some(s => s.name === name)) throw new Error('Wpisz nową, niepowtarzającą się nazwę zestawu.');
      if (sets.length >= 10) throw new Error('Możesz zapisać maksymalnie 10 zestawów.');
      active = name; index = 0; flipped = false;
      persist([...sets, { name, items: [] }]);
      setName.value = '';
      status.textContent = 'Zapisano zestaw.';
    } catch (error) { status.textContent = error.message; }
  });
  const append = button('Dodaj fiszkę', () => {
    try {
      const set = context.data().cards.find(item => item.name === active);
      if (!set) throw new Error('Najpierw wybierz albo utwórz zestaw.');
      const card = { front: front.value.trim(), back: back.value.trim() };
      if (!card.front || !card.back) throw new Error('Wpisz treść obu stron fiszki.');
      if (set.items.length >= 300) throw new Error('Zestaw może zawierać do 300 fiszek.');
      index = set.items.length;
      flipped = false;
      persist(context.data().cards.map(item => item === set ? { ...set, items: [...set.items, card] } : item));
      front.value = back.value = '';
      status.textContent = 'Zapisano fiszkę.';
    } catch (error) { status.textContent = error.message; }
  }, 'button primary');
  const remove = button('Usuń zestaw', () => {
    if (!active || !confirm(`Usunąć zestaw „${active}” razem z kartami?`)) return;
    try { persist(context.data().cards.filter(item => item.name !== active)); status.textContent = 'Usunięto zestaw.'; }
    catch (error) { status.textContent = error.message; }
  });
  const exportDecks = button('Pobierz zestawy', () => download(JSON.stringify({ format: 'kombajn-fiszki', version: 1, cards: context.data().cards }, null, 2),
    'fiszki-kombajnu.json', 'application/json'));
  const importDecks = button('Dodaj zestawy z pliku', async () => {
    try {
      const file = input.files[0];
      if (!file || file.size > 5_000_000) throw new Error('Wybierz plik z zestawami o rozmiarze do 5 MB.');
      const raw = JSON.parse(await file.text());
      if (raw?.format !== 'kombajn-fiszki' || raw.version !== 1 || !Array.isArray(raw.cards)) throw new Error('Plik ma niewłaściwy format zestawów.');
      const sets = validateData({ cards: raw.cards }).cards;
      const combined = [...context.data().cards];
      for (const set of sets) {
        const name = set.name.trim();
        if (!name || set.items.some(card => !card.front.trim() || !card.back.trim())) throw new Error('Zestaw i obie strony każdej fiszki muszą zawierać treść.');
        const names = new Set(combined.map(item => item.name));
        let unique = name;
        let number = 2;
        while (names.has(unique)) {
          const suffix = ` (${number++})`;
          unique = name.slice(0, 120 - suffix.length) + suffix;
        }
        combined.push({ name: unique, items: set.items });
      }
      if (combined.length > 10) throw new Error('Import przekroczyłby limit 10 zestawów.');
      persist(combined);
      status.textContent = `Importowane zestawy: ${sets.length}.`;
      input.value = '';
    } catch (error) { status.textContent = error instanceof SyntaxError ? 'Plik nie jest poprawnym JSON-em.' : error.message; }
  });
  root.append(setLabel, el('div', { class: 'actions' }, create), selectLabel, deck, el('div', { class: 'split' }, frontLabel, backLabel),
    el('div', { class: 'actions' }, append, remove), el('h2', {}, 'Import i eksport'), importLabel,
    el('div', { class: 'actions' }, importDecks, exportDecks), status);
  render();
}
