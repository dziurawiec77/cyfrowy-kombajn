# Stan projektu Cyfrowy Kombajn

- Wydanie: **V1.1**, 9 grudnia 2026 r.
- Repozytorium: [dziurawiec77/cyfrowy-kombajn](https://github.com/dziurawiec77/cyfrowy-kombajn), publiczna gałąź `main`.
- Produkcja: [cyfrowy-kombajn.vercel.app](https://cyfrowy-kombajn.vercel.app/), projekt `cyfrowy-kombajn` na planie Hobby.
- Wdrożenie produkcyjne: `dpl_HHGzbFhL7ShnU7qQjAbTPSoy4ek2`, commit `ad7cfbb2948b25ace3f9d44c6c0616a2bb89a1b9`, READY. Regresja produkcyjna 54/54; bez sesji zasoby zwracają HTTP 401.
- Zakres: 54 narzędzia, siedem kategorii, korekta katalogu, trzy motywy w nagłówku i prywatna bramka po stronie serwera. Sekrety produkcyjne i preview są wyłącznie w Vercel.
- GitHub Pages: witryna wyłączona po potwierdzeniu Vercela, dawny adres HTTP 404. Stary workflow Pages został wyłączony ręcznie. Nowy workflow CI wyłącznie do testów zakończony sukcesem (48297002477; oba warianty wraz z instalacją PWA).
- Automatyczne wdrażanie z main: wdrożenie z kodu GitHub działa, natomiast stałe powiązanie projektu wymaga dodania tego repozytorium do zakresu istniejącej aplikacji Vercel w GitHub. GitHub żąda dodatkowego potwierdzenia właściciela.
- Testy: `RAPORT-TESTOW.md`. Odtworzenie: `RESUME.md`.
