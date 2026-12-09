# Raport testów — punkt kontrolny 9 grudnia 2026

- `npm test`: 7 zaliczonych testów (Unicode, wielkość liter, porządkowanie, sortowanie, diff i limit, dosłowna zamiana, walidacja kopii).
- `npm run build`: prawidłowy katalog statyczny w podkatalogu testowym odpowiadającym ścieżce GitHub Pages.
- Chromium, ekran 390 × 844: 8/8 narzędzi tekstowych zaliczyło przebiegi przez interfejs. Sprawdzono wyszukiwanie bez polskich znaków, ulubione, zapis i pobranie notatki, literalną zamianę, błąd pustego wyszukiwania, zmianę motywu oraz kopię i przywrócenie danych.
- Chromium: podgląd Markdown pokazał sformatowaną treść; usunął skrypt i obraz z nieufnego wejścia. Test nie odnotował żądań zewnętrznych ani błędów JavaScript.
- Chromium: manifest i wszystkie trzy ikony odpowiedziały poprawnie. Po pobraniu zasobów sprawdzono ponowne wejście offline, odczyt notatki i konwersję Markdown.
- Instalacja na urządzeniu, pełna dostępność, kolejne 46 narzędzi i końcowa regresja są w dalszym zakresie.

## Drugi punkt kontrolny

- Testy jednostkowe: 16/16, w tym CIDR od /0 do /32, BigInt, Base64, polskie liczby i CSV, dni ustawowo wolne oraz przypadki roku przestępnego.
- Testy z interfejsu Chromium: 25/25, w tym pobranie PNG z QR i odczyt tego samego pliku, 2 pliki CSV reprezentujące formaty logów sprzętowych (UTF-8 BOM, Windows-1252), eksport struktury i listy kontrolnej oraz przywrócenie oznaczenia zadania. Dane pomiarowe w plikach testowych są syntetyczne.
- GitHub Actions, pierwsze uruchomienie nr 48194700506: sukces. Strona odpowiedziała HTTP 200.

## Trzeci punkt kontrolny

- Lokalne testy Chromium: 47/47. Dodano rzeczywiste pliki graficzne PNG i JPG z metadanymi EXIF, test konwersji JPG i WebP, ograniczenia kadru, kolaż, znak wodny, palety i odczyt konkretnego piksela.
- Zgodność obliczeń sprawdzono na wartościach odniesienia dla testu chi-kwadrat, kwantyli rozkładów i odległości geograficznej. Przetestowano kalkulatory w przeglądarce, import/eksport fiszek, bezpieczny CSV i zapis APA.
- Drugie wdrożenie GitHub Actions nr 48196007866 zakończone sukcesem.

## Wydanie V1.0

- Node.js: **31/31** testów, w tym obliczenia statystyczne i geograficzne, zakresy stron PDF, strumieniowy SHA-256, CRC ZIP i walidacja ścieżek.
- Chromium: **54/54** narzędzi przeszło przebieg z poziomu interfejsu. Sprawdzono cztery szerokości ekranu (320, 390, 768 i 1366 px), nawigację klawiaturą oraz 57 widoków z axe-core według automatycznych reguł WCAG 2.1 A/AA. W tych widokach automat nie wykrył naruszeń.
- W plikach PDF sprawdzono liczbę, rozmiar, obrót i ułożenie stron oraz odrzucenie aktywnego łącza w nowym dokumencie. Obraz PNG zweryfikowano przez odczyt sygnatury i wymiarów. ZIP sprawdzono niezależnym czytnikiem Python i testem CRC.
- Sprawdzono podgląd Markdown, zakaz zdalnych zasobów, blokadę niebezpiecznych ścieżek ZIP, definicję identyfikatora oraz zakresu PWA, kompletne pobranie zasobów, odczyt offline notatki oraz konwersję Markdown i PDF w trybie offline.
- Pełną instalację sprawdza osobny przebieg Chromium w GitHub Actions. Kontrola PWA na telefonie fizycznym i ręczny audyt z czytnikiem ekranu pozostają poza zakresem zweryfikowanym w tym raporcie.

## V1.1 — regresja

- 35/35 testów w Node.js: 31 wcześniejszych oraz 4 dla bramki, bezpośrednich zasobów, podpisu, czasu sesji, ograniczenia prób, rozdzielenia instancji i żądań cross-origin.
- Test przeglądarkowy publicznego wariantu: 54/54 narzędzia, cztery szerokości, 114 widoków axe (po 57 w jasnym i ciemnym motywie), manifest, PWA i offline.
- Prywatny wariant na lokalnym serwerze: 54/54 narzędzia, cztery szerokości, 114 widoków axe, bramka w dwóch motywach, Enter, pokazanie hasła, zapamiętanie motywu, PWA, blokada w wielu kartach, kontrola zasobów bez sesji i brak dostępu offline. Test używał wyłącznie sztucznych danych sesji. Weryfikacja produkcyjna opisana poniżej.

## V1.1 — rzeczywiste wdrożenie produkcyjne

- Vercel Hobby, produkcja: **https://cyfrowy-kombajn.vercel.app/**. Wdrożenie `dpl_HHGzbFhL7ShnU7qQjAbTPSoy4ek2`, READY, źródło `ad7cfbb2948b25ace3f9d44c6c0616a2bb89a1b9`.
- Wynik pełnej regresji na publicznie osiągalnym, prywatnym adresie: **54/54**, 4 szerokości, 114 widoków axe (jasny i ciemny), bramka, sesja, blokada między kartami, ochrona offline i instalowalność PWA — OK.
- HTTP 200 dla bramki; bez sesji bezpośrednie żądania app.js, manifestu, Service Workera i zasobów PDF zwracają HTTP 401 oraz Cache-Control: no-store. Po odblokowaniu komplet narzędzi działa. Po blokadzie brak wejścia z cache.
- Włączono limit IP Vercel WAF, 20 żądań POST logowania/600 s, oprócz limitu 5 błędów/10 minut w aplikacji. Liczniki lokalne instancji nie stanowią współdzielonej bazy danych; reguła WAF ogranicza próby także pomiędzy instancjami.
- Poprzedni workflow GitHub Pages wyłączony ręcznie, produkcyjny adres GitHub Pages zwraca HTTP 404. Repozytorium zachowane.
- Ograniczenia: testy axe to automatyczny audyt wybranych reguł, nie pełna certyfikacja WCAG. Testy nie obejmowały fizycznego telefonu. Prywatny wariant wymaga internetu; zamknięcie sesji nie usuwa zapisywanych lokalnie danych użytkownika. Kod repozytorium celowo pozostał publiczny.
- Pierwsza produkcja została wdrożona bezpośrednio z GitHub i przetestowana. Następnie właściciel zatwierdził zakres uprawnień i skonfigurowano trwałe powiązanie z repozytorium.
- Nowy workflow CI bez publikacji Pages: uruchomienie nr 48297002477, job 148278994176, status success. Testy 35/35, wariant publiczny i prywatny po 54/54, 114 widoków axe w każdym wariancie; w obu wykonano także rzeczywistą instalację i uruchomienie PWA przez Chromium w osobnym profilu. [Wynik CI](https://github.com/dziurawiec77/cyfrowy-kombajn/actions/runs/48297002477).

## V1.1 — weryfikacja automatycznego wdrożenia

- GitHub: commit `ff668ffb1cff91ccc3a1299bca6f6dfd4e42d086` z main uruchomił samoczynnie Vercel bez ręcznego deploya.
- Vercel: `dpl_GpS1cn9vW7tRd2UJfx2uEJWbZ59u`, source=git, target=production, READY; domena produkcyjna przypisana.
- Wynik budowania: 35/35, katalog publiczny pusty. Kontrola HTTP: bramka 200, skrypt bez sesji 401, stare Pages 404.
- Ponowna pełna regresja Chromium na tym automatycznym wdrożeniu: 54/54, cztery szerokości, 114 widoków axe w obu motywach, bramka, PWA, sesja, blokada między kartami i ochrona offline — OK.
