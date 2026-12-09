const key = 'cyfrowy-kombajn:data:v1';
export const defaults = Object.freeze({ theme: 'system', favorites: [], recent: [], note: '', tasks: [], cards: [] });
const themes = new Set(['system', 'light', 'dark']);

function boundedString(value, max) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Dane mają nieprawidłowy typ lub rozmiar.');
  return value;
}

function boundedList(value, max) {
  if (!Array.isArray(value) || value.length > max) throw new Error('Nieprawidłowa lista w pliku kopii.');
  return value;
}

export function validateData(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Oczekiwano obiektu z danymi aplikacji.');
  const value = { ...defaults, ...raw };
  if (!themes.has(value.theme)) throw new Error('Nieznany motyw.');
  const ids = (list, max) => [...new Set(boundedList(list, max).map(x => boundedString(x, 80)))];
  const tasks = boundedList(value.tasks, 500).map(item => {
    if (typeof item?.done !== 'boolean') throw new Error('Brakuje stanu ukończenia zadania.');
    return { text: boundedString(item.text, 500), done: item.done };
  });
  const cards = boundedList(value.cards, 10).map(set => ({
    name: boundedString(set?.name, 120),
    items: boundedList(set?.items, 300).map(card => ({
      front: boundedString(card?.front, 2000), back: boundedString(card?.back, 2000)
    }))
  }));
  return {
    theme: value.theme, favorites: ids(value.favorites, 54), recent: ids(value.recent, 12),
    note: boundedString(value.note, 200_000), tasks, cards
  };
}

export function loadData() {
  try {
    const stored = localStorage.getItem(key);
    return { value: validateData(stored ? JSON.parse(stored) : defaults), warning: '' };
  } catch {
    return { value: validateData(defaults), warning: 'Nie udało się odczytać danych z pamięci przeglądarki.' };
  }
}
export function saveData(value) {
  const safe = validateData(value);
  localStorage.setItem(key, JSON.stringify(safe));
  return safe;
}
export function importData(text) {
  const raw = JSON.parse(text);
  if (raw?.format !== 'cyfrowy-kombajn' || raw.version !== 1) throw new Error('Wybierz kopię Cyfrowego Kombajnu w formacie 1.');
  return validateData(raw.data);
}
