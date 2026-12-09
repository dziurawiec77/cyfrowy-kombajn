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

register('it', () => import('./tool-it.js'), [
  ['qr', 'Kody QR', 'Utwórz kod z tekstu i odczytaj treść ze zdjęcia.'],
  ['uuid', 'Generator UUID', 'Wylosuj identyfikatory UUID w wersji 4.'],
  ['json', 'Edytor i walidator JSON', 'Edytuj, sprawdź i sformatuj dane JSON.'],
  ['base64', 'Kodowanie Base64', 'Zamień tekst UTF-8 na Base64 lub odczytaj go z kodu.'],
  ['systemy', 'Systemy liczbowe', 'Przelicz liczby całkowite między BIN, DEC, HEX i OCT.'],
  ['cidr', 'Kalkulator podsieci IPv4', 'Oblicz maskę, zakres adresów i pulę hostów dla CIDR.'],
  ['url', 'Analizator adresów URL', 'Rozłóż URL na części i odczytaj parametry zapytania.'],
  ['pobieranie', 'Czas pobierania pliku', 'Oszacuj czas na podstawie rozmiaru pliku i szybkości łącza.'],
  ['logi', 'Analizator logów CSV', 'Wyświetl minimum, maksimum, średnią i wykres pomiarów.', 'HWiNFO AIDA64 temperatura sprzęt'],
  ['katalogi', 'Struktura katalogów', 'Zbuduj drzewo plików projektu i wyeksportuj ścieżki.']
]);

register('czas', () => import('./tool-time.js'), [
  ['wiek', 'Wiek i różnica dat', 'Oblicz odstęp między dwiema datami w latach, miesiącach i dniach.'],
  ['robocze', 'Dni robocze', 'Policz dni pracy w zakresie dat z opcją świąt w Polsce.'],
  ['zegar', 'Stoper i minutnik', 'Zmierz upływ czasu lub ustaw limit odliczania.'],
  ['odliczanie', 'Odliczanie do daty', 'Sprawdź, ile czasu zostało do wybranego terminu.'],
  ['zadania', 'Lista zadań', 'Dodawaj zadania, zaznaczaj ukończone i zachowaj listę lokalnie.'],
  ['losowanie', 'Losowanie i koło decyzyjne', 'Podaj opcje i wylosuj pozycję na kole.'],
  ['lista', 'Generator list kontrolnych', 'Stwórz listę do odhaczania i pobierz jako Markdown lub TXT.']
]);

register('geografia', () => import('./tool-geo.js'), [
  ['panstwa', 'Porównywarka państw', 'Porównaj ludność i powierzchnię dwóch państw albo terytoriów.'],
  ['flagi', 'Flagi, stolice i kody', 'Sprawdź flagę, stolicę oraz kody państw i terytoriów.'],
  ['odleglosc', 'Odległość geograficzna', 'Oblicz odległość po powierzchni między dwoma punktami.'],
  ['wspolrzedne', 'Konwerter współrzędnych', 'Przelicz zapis dziesiętny oraz stopnie, minuty i sekundy.'],
  ['gestosc', 'Gęstość zaludnienia', 'Podziel liczbę ludności przez powierzchnię w km².']
]);

register('statystyka', () => import('./tool-stats.js'), [
  ['opisowa', 'Statystyka opisowa', 'Oblicz średnią, medianę, kwartyle, wariancję i inne miary.'],
  ['korelacja', 'Korelacja Pearsona i Spearmana', 'Oceń siłę i kierunek zależności między parami obserwacji.'],
  ['liczebnosc', 'Liczebność próby', 'Oszacuj wymaganą próbę do badania proporcji.'],
  ['ufnosc', 'Przedziały ufności', 'Wyznacz przedział dla średniej lub proporcji.'],
  ['chi2', 'Test chi-kwadrat', 'Sprawdź niezależność cech lub zgodność z rozkładem.'],
  ['wykrescsv', 'Tabele i wykresy z CSV', 'Wyświetl tabelę i wykres z wybranych kolumn.'],
  ['oceny', 'Średnia ważona ocen', 'Oblicz średnią z ocen i przypisanych im wag.'],
  ['apa', 'Bibliografia APA 7', 'Ułóż bibliografię książek, artykułów i stron z podanych danych.'],
  ['csvjson', 'Konwerter CSV i JSON', 'Zamień tabelę CSV na tablicę obiektów JSON albo odwrotnie.'],
  ['fiszki', 'Fiszki', 'Twórz zestawy, powtarzaj materiał i wymieniaj pliki z kartami.']
]);

register('obrazy', () => import('./tool-image.js'), [
  ['konwersja', 'Konwerter obrazów', 'Przekonwertuj plik między JPG, PNG i WebP.'],
  ['przytnij', 'Wymiary i przycinanie', 'Wybierz kadr, zmień wymiary i pobierz plik PNG.'],
  ['kolaz', 'Kolaże', 'Połącz zdjęcia na wspólnym obrazie z regulowaną siatką.'],
  ['znak', 'Znak wodny', 'Dodaj tekstowy znak wodny z własnym rozmiarem i kryciem.'],
  ['exif', 'Odczyt EXIF', 'Odczytaj metadane zdjęcia, w tym dostępne dane aparatu i GPS.'],
  ['palety', 'Generator palet kolorów', 'Wybierz kolor bazowy i wygeneruj zgodną paletę.'],
  ['kolory', 'Pobieranie kolorów z obrazu', 'Wybierz dowolny piksel i odczytaj jego kolor.']
]);

register('pliki', () => import('./tool-files.js'), [
  ['laczpdf', 'Łączenie PDF', 'Połącz dokumenty PDF w wybranej kolejności w jeden plik.'],
  ['dzielpdf', 'Dzielenie PDF', 'Wyodrębnij wybrane strony do jednego PDF lub do osobnych plików.'],
  ['obrocpdf', 'Obrót i kolejność stron PDF', 'Obróć zaznaczone strony i ułóż dokument na nowo.'],
  ['fotopdf', 'Zdjęcia do PDF', 'Połącz zdjęcia JPG, PNG i WebP w wielostronicowy dokument.'],
  ['pdfobrazy', 'PDF na obrazy', 'Zapisz wybrane strony jako obrazy PNG lub JPG.'],
  ['zip', 'Archiwa ZIP', 'Utwórz archiwum i rozpakuj pliki z istniejącego ZIP-a.'],
  ['sha256', 'Sumy SHA-256', 'Oblicz i porównaj sumy kontrolne plików.']
]);
