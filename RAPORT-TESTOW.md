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
- Prywatny wariant na lokalnym serwerze: 54/54 narzędzia, cztery szerokości, 114 widoków axe, bramka w dwóch motywach, Enter, pokazanie hasła, zapamiętanie motywu, PWA, blokada w wielu kartach, kontrola zasobów bez sesji i brak dostępu offline. Test używał wyłącznie sztucznych danych sesji. Weryfikacja produkcyjna nastąpi po publikacji.
