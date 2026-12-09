# Stan projektu Cyfrowy Kombajn

- Wydanie: **V1.1**, 9 grudnia 2026 r.
- Repozytorium: [dziurawiec77/cyfrowy-kombajn](https://github.com/dziurawiec77/cyfrowy-kombajn), publiczna gałąź `main`.
- Produkcja: [cyfrowy-kombajn.vercel.app](https://cyfrowy-kombajn.vercel.app/), projekt `cyfrowy-kombajn` na planie Hobby.
- Pierwsze wdrożenie produkcyjne: `dpl_HHGzbFhL7ShnU7qQjAbTPSoy4ek2`, commit `ad7cfbb2948b25ace3f9d44c6c0616a2bb89a1b9`, READY. Regresja produkcyjna 54/54; bez sesji zasoby zwracają HTTP 401.
- Zakres: 54 narzędzia, siedem kategorii, korekta katalogu, trzy motywy w nagłówku i prywatna bramka po stronie serwera. Sekrety produkcyjne i preview są wyłącznie w Vercel.
- GitHub Pages: witryna wyłączona po potwierdzeniu Vercela, dawny adres HTTP 404. Stary workflow Pages został wyłączony ręcznie. Nowy workflow CI wyłącznie do testów zakończony sukcesem (48297002477; oba warianty wraz z instalacją PWA).
- Integracja Vercel–GitHub: właściciel potwierdził dostęp, dodano wyłącznie repozytorium `cyfrowy-kombajn` do istniejącej instalacji i połączono projekt z repozytorium. Automatyczne wdrożenie produkcyjne wywołane commitem `ff668ffb1cff91ccc3a1299bca6f6dfd4e42d086` z `main`: `dpl_GpS1cn9vW7tRd2UJfx2uEJWbZ59u`, READY (source=git), alias domeny produkcyjnej przypisany. Wdrożenie przeszło 35/35 testów podczas budowania i pełną regresję produkcyjną 54/54. Kolejne commity na main wdrażają się automatycznie.
- Kompletne archiwum V1.1 zapisane i odtworzone; manifest SHA-256 zweryfikowany; raport zawiera potwierdzenie integracji.
- Testy: `RAPORT-TESTOW.md`. Odtworzenie: `RESUME.md`.
