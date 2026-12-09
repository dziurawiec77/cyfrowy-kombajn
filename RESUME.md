# Wznowienie prac

1. Pobierz aktualną gałąź `main` z https://github.com/dziurawiec77/cyfrowy-kombajn.
2. Przeczytaj `PROJECT_STATE.md`, `TODO.md` i `CHANGELOG.md`.
3. Katalog zawiera 47 sprawdzonych narzędzi z sześciu kategorii. Pozostało ukończenie i zweryfikowanie modułu plików, regresja oraz ZIP V1.0. Po odtworzeniu uruchom `npm ci`, `npm test` i `npm run build`. Wdróż ukończone moduły po testach.
4. Używaj względnych ścieżek zasobów, aby obsłużyć podkatalog GitHub Pages. Własny cache PWA musi mieć prefiks projektu, ponieważ Przybornik korzysta z tego samego hosta.
5. Przy wznawianiu wykonaj testy poprzedniego etapu, zachowaj istniejące dane i kontynuuj od kolejnej pozycji.
6. Zapis integracji przez GitHub zwracał HTTP 403 dla nowego repozytorium. Konto `dziurawiec77` ma dostęp właściciela przez interfejs GitHub, gdzie powstała już gałąź `main`.
7. Test w Chromium: zainstaluj Playwright, uruchom aplikację lokalnie w podkatalogu i wywołaj `python3 browser-test.py ADRES_APLIKACJI`. Opcja `--chromium` pozwala wskazać lokalną przeglądarkę.
