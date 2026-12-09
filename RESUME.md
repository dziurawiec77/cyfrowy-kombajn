# Odtworzenie Cyfrowego Kombajnu V1.0

1. Pobierz pliki z gałęzi `main` z [GitHuba](https://github.com/dziurawiec77/cyfrowy-kombajn) albo rozpakuj `CYFROWY-KOMBAJN-V1.0-KOMPLET.zip`.
2. Rozpakowane archiwum sprawdź poleceniem `sha256sum -c SHA256SUMS.txt` w katalogu głównym. Manifest obejmuje kod, lokalne zasoby, licencje, raport i gotowy katalog `dist`.
3. Dla gotowego katalogu `dist` uruchom `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist`. Otwórz http://127.0.0.1:5173/. Na Windows użyj `py -m http.server 5173 --bind 127.0.0.1 --directory dist`.
4. Dla źródeł użyj Node.js 22+ i wykonaj `npm ci`, `npm test` i `npm run build`. Build nie pobiera bibliotek. Potem uruchom serwer dla nowego `dist`. Instrukcja testów Chromium jest w `README.md`.
5. Do odtworzenia publicznej publikacji potrzebna jest gałąź `main` i konfiguracja GitHub Pages z opcją GitHub Actions w **Settings → Pages → Build and deployment → Source**. Workflow testuje i publikuje pliki z `dist`.
6. Dane użytkownika importuje się z kopii JSON w ustawieniach aplikacji. Kopia źródeł nie zawiera prywatnych notatek, fiszek ani plików użytkownika.

Stan wydania, wyniki testów i pochodzenie lokalnych danych są odpowiednio w `PROJECT_STATE.md`, `RAPORT-TESTOW.md` oraz `DANE-GEOGRAFICZNE.md`.
