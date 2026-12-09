# Raport testów — punkt kontrolny 9 grudnia 2026

- `npm test`: 7 zaliczonych testów (Unicode, wielkość liter, porządkowanie, sortowanie, diff i limit, dosłowna zamiana, walidacja kopii).
- `npm run build`: prawidłowy katalog statyczny w podkatalogu testowym odpowiadającym ścieżce GitHub Pages.
- Chromium, ekran 390 × 844: 8/8 narzędzi tekstowych zaliczyło przebiegi przez interfejs. Sprawdzono wyszukiwanie bez polskich znaków, ulubione, zapis i pobranie notatki, literalną zamianę, błąd pustego wyszukiwania, zmianę motywu oraz kopię i przywrócenie danych.
- Chromium: podgląd Markdown pokazał sformatowaną treść; usunął skrypt i obraz z nieufnego wejścia. Test nie odnotował żądań zewnętrznych ani błędów JavaScript.
- Chromium: manifest i wszystkie trzy ikony odpowiedziały poprawnie. Po pobraniu zasobów sprawdzono ponowne wejście offline, odczyt notatki i konwersję Markdown.
- Instalacja na urządzeniu, pełna dostępność, kolejne 46 narzędzi i końcowa regresja są w dalszym zakresie.
