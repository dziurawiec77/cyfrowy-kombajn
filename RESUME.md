# Instruktaż odtworzenia V1.1

1. Pobierz kompletne archiwum albo publiczny kod `main` z GitHub. Po rozpakowaniu sprawdź manifest: `sha256sum -c SHA256SUMS.txt`.
2. Wymagane: Node.js 22+ i Python 3. W katalogu źródłowym wykonaj `npm ci`, `npm test`, `npm run build`, `npm run dev`. Publiczna wersja działa na http://127.0.0.1:5173/.
3. Wariant Vercel: `npm run build:vercel`. Projekt Vercel ustaw na Other, build zgodny z vercel.json i gałąź main. Dwie zmienne typu Secret, `KOMBAJN_PASSWORD` i `KOMBAJN_SESSION_SECRET`, dodaj na produkcji i preview. Nie zapisuj ich w kodzie, archiwum ani w pliku .env dołączanym do repozytorium.
4. Lokalny wariant prywatny można testować z tymczasowymi, dowolnymi wartościami obu zmiennych i poleceniem `npm run dev:private` na http://127.0.0.1:5174/. Sekret podpisu powinien mieć co najmniej 32 znaki.
5. Test przeglądarkowy: zainstaluj Playwright 1.62.0 i Chromium, uruchom `python browser-test.py ADRES/` dla publicznej wersji albo z flagą `--private` i ustawioną w środowisku testowym zmienną `KOMBAJN_TEST_PASSWORD` dla prywatnej wersji.
6. Produkcja jest już dostępna pod https://cyfrowy-kombajn.vercel.app/. Dawne GitHub Pages i jego workflow są wyłączone. Nie włączaj starej publikacji przy odtwarzaniu w nowym repozytorium.
7. Do domknięcia automatycznego wdrażania w istniejącym projekcie: właściciel zatwierdza dostęp istniejącej aplikacji Vercel w GitHub do repozytorium `dziurawiec77/cyfrowy-kombajn`. W Vercel → Settings → Git połącz to repozytorium, ustaw gałąź produkcyjną main i sprawdź następny commit.
8. Po powiązaniu Git przetestuj bramkę i bezpośrednie zasoby w nowym wdrożeniu. CI `ci.yml` jedynie testuje aplikację, nie publikuje GitHub Pages. Stan i wyniki: `PROJECT_STATE.md` i `RAPORT-TESTOW.md`.
