export const categories = [
  { id: 'pliki', label: 'Pliki i dokumenty', icon: 'file', color: 'blue' },
  { id: 'obrazy', label: 'Obrazy i grafika', icon: 'image', color: 'purple' },
  { id: 'tekst', label: 'Tekst', icon: 'text', color: 'mint' },
  { id: 'it', label: 'Informatyka i internet', icon: 'code', color: 'orange' },
  { id: 'statystyka', label: 'Statystyka i studia', icon: 'chart', color: 'pink' },
  { id: 'czas', label: 'Czas i organizacja', icon: 'clock', color: 'yellow' },
  { id: 'geografia', label: 'Geografia', icon: 'globe', color: 'sky' }
];

const tools = [];
export function register(category, load, entries) {
  for (const [id, label, description, aliases = ''] of entries) {
    tools.push({ id, label, description, category, aliases, load });
  }
}
export { tools };

register('tekst', () => import('./tool-text.js'), [
  ['licznik', 'Licznik tekstu', 'Policz słowa, znaki, zdania, wiersze i akapity.', 'wyrazy'],
  ['litery', 'Wielkość liter', 'Zamień tekst na małe litery, wielkie litery lub zapis tytułowy.'],
  ['porzadki', 'Porządkowanie tekstu', 'Usuń nadmiarowe odstępy, puste lub powtórzone wiersze.'],
  ['sortowanie', 'Sortowanie wierszy', 'Uporządkuj wiersze alfabetycznie lub liczbowo.'],
  ['roznice', 'Porównanie tekstów', 'Zobacz dodane i usunięte wiersze w dwóch wersjach tekstu.', 'diff'],
  ['notatnik', 'Notatnik', 'Zapisuj notatkę w przeglądarce i pobierz ją jako TXT.'],
  ['markdown', 'Markdown → HTML', 'Przekonwertuj Markdown i sprawdź wynik w bezpiecznym podglądzie.'],
  ['zamiana', 'Wyszukiwanie i zamiana', 'Znajdź podany tekst i zamień jego wystąpienia.']
]);
