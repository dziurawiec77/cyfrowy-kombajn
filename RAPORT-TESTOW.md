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
