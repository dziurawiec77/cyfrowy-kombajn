# Wznowienie prac

1. Pobierz aktualną gałąź `main` z https://github.com/dziurawiec77/cyfrowy-kombajn.
2. Przeczytaj `PROJECT_STATE.md`, `TODO.md` i `CHANGELOG.md`.
3. Pierwszy etap obejmuje wspólny interfejs oraz 8 ukończonych i sprawdzonych narzędzi tekstowych. Kolejny etap to wdrożenie pierwszego modułu i rozszerzanie katalogu o pozostałe kategorie. Po odtworzeniu uruchom `npm ci`, `npm test` i `npm run build`. Przy wdrażaniu pokazuj wyłącznie narzędzia z działającymi modułami i testami.
4. Używaj względnych ścieżek zasobów, aby obsłużyć podkatalog GitHub Pages. Własny cache PWA musi mieć prefiks projektu, ponieważ Przybornik korzysta z tego samego hosta.
5. Przy wznawianiu wykonaj testy poprzedniego etapu, zachowaj istniejące dane i kontynuuj od kolejnej pozycji.
6. Zapis integracji przez GitHub zwracał HTTP 403 dla nowego repozytorium. Konto `dziurawiec77` ma dostęp właściciela przez interfejs GitHub, gdzie powstała już gałąź `main`.
7. Test w Chromium: zainstaluj Playwright, uruchom aplikację lokalnie w podkatalogu i wywołaj `python3 browser-test.py ADRES_APLIKACJI`. Opcja `--chromium` pozwala wskazać lokalną przeglądarkę.
