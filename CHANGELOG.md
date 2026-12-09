# Historia zmian

## 2026-12-09

- Utworzono repozytorium publiczne i gałąź `main`.
- Zapisano zakres 54 narzędzi, kryteria wydania i punkt wznowienia.
- Dodano katalog, wyszukiwarkę, ulubione, ustawienia, kopię danych, PWA i osiem narzędzi tekstowych.
- Zaliczone testy jednostkowe oraz test przeglądarkowy kategorii Tekst.
- Wdrożono pierwszą wersję przez GitHub Actions. Dodano i zweryfikowano 10 narzędzi informatycznych i 7 organizacyjnych.
- Dodano geografię, statystykę i obrazy. Działają 47 narzędzia w sześciu kategoriach.

## V1.0

- Ukończono 54 narzędzia w siedmiu kategoriach. Dodano narzędzia PDF, ZIP i SHA-256 oraz pobieranie całego pakietu do pracy offline.
- Ustalono identyfikator PWA zgodny z adresem początkowym projektu, aby instalacja była rozpoznawana w podkatalogu GitHub Pages.

## V1.1 — 9 grudnia 2026 r.

- Usunięto surowe puste wartości w renderCatalog(), dzięki czemu katalog nie pokazuje napisu „null”.
- Dodano nagłówkowe ikony motywów i wspólny mechanizm preferencji.
- Dodano prywatną kompilację Vercel, bramkę serwerową, podpisaną sesję, limit prób i blokadę kart.
- Rozdzielono publiczną, samodzielną kompilację offline od prywatnego wariantu z sieciowym Service Workerem.

- Zweryfikowano produkcyjne wdrożenie Vercel, wynik regresji 54/54. Wyłączono starą publikację i workflow GitHub Pages. Zachowano historię oraz publiczne źródła.

- Po autoryzacji właściciela dołączono repozytorium do istniejącej integracji GitHub–Vercel i powiązano projekt.
- Potwierdzono produkcyjne automatyczne wdrożenie z main: ff668ff, READY.
