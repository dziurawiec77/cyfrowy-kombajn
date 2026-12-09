# Cyfrowy Kombajn V1.1

Statyczna aplikacja z 54 narzędziami po polsku, podzielonymi na 7 kategorii. Operacje na treści plików i danych odbywają się na urządzeniu użytkownika.

[Produkcja Vercel](https://cyfrowy-kombajn.vercel.app/) · [Stan wdrożenia](PROJECT_STATE.md) · [Lista prac](TODO.md) · [Wznowienie](RESUME.md) · [Przybornik](https://dziurawiec77.github.io/przybornik/)

## Uruchomienie lokalne

Wymagany Node.js 22 lub nowszy oraz Python 3 do uruchomienia lokalnego serwera.

```bash
npm ci
npm test
npm run build
npm run dev
```

Otwórz http://127.0.0.1:5173/. Ta kompilacja jest publiczną wersją kodu, którą można uruchomić bez prywatnego hasła właściciela.

## Dane i praca offline

Aplikacja przechowuje ustawienia, ulubione, historię i notatki w przeglądarce. W ustawieniach można pobrać i przywrócić kopię JSON. W publicznej kompilacji po pierwszej wizycie katalog jest dostępny offline. Odwiedź narzędzie i wykonaj w nim operację online, aby zapisać potrzebne pliki. W ustawieniach przycisk „Pobierz wszystkie narzędzia do pracy offline” pobiera cały pakiet w jednej operacji. Po pełnym pobraniu można wejść do każdego modułu bez internetu. W prywatnym wdrożeniu Vercel wszystkie zasoby są dostarczane po sprawdzeniu sesji. Tryb prywatny wymaga internetu i nie udostępnia funkcji pobierania zasobów offline.

## Biblioteki

- Marked 16.4.2, MIT, [licencja](LICENSE-marked.md).
- DOMPurify 3.5.1, Apache-2.0, [licencja](LICENSE-dompurify.txt).
- QR Code Generator 2.0.4, MIT, [licencja](LICENSE-qrcode.txt).
- jsQR 1.4.0, Apache-2.0, [licencja](LICENSE-jsqr.txt).
- exifr 7.1.3, MIT, [licencja](LICENSE-exifr.txt).
- [Pochodzenie, aktualność i licencje danych geograficznych](DANE-GEOGRAFICZNE.md).
- fflate 0.8.2, MIT, [licencja](LICENSE-fflate.txt).
- pdf-lib 1.17.1, MIT, [licencja](LICENSE-pdf-lib.md).
- PDF.js 6.5.438, Apache-2.0, [licencja](LICENSE-pdfjs.txt). Licencje fontów, profili kolorów i dekoderów są w odpowiednich podkatalogach `pdf-assets.zip`.
- @noble/hashes 2.0.1, MIT, [licencja](LICENSE-noble-hashes.txt).
- axe-core 4.11.1, MPL-2.0, [licencja](LICENSE-axe.txt) i [noty](LICENSE-axe-third-party.txt). Biblioteka jest używana podczas testów.

## Instalacja PWA i ograniczenia

1. Otwórz aplikację przez HTTPS. W obsługiwanej przeglądarce użyj przycisku „Zainstaluj” lub instalacji w menu przeglądarki. Na iOS użyj Safari i opcji „Do ekranu początkowego” w menu udostępniania.
2. Prywatna aplikacja PWA wymaga połączenia z internetem. W lokalnej kompilacji publicznej możesz pobrać zasoby w ustawieniach.
3. Eksport danych użytkownika znajdziesz w ustawieniach. Eksportuj kopię przed czyszczeniem danych witryny.
4. Odwiedź formularz narzędzia, aby poznać limity jego plików. Podczas edycji PDF usuwane są akcje i interaktywne adnotacje. PDF do obrazów może odczytać dokument z hasłem. Rozpakowanie ZIP do katalogu jest dostępne w przeglądarkach obsługujących File System Access. Pozostałe obsługiwane przeglądarki umożliwiają pobieranie poszczególnych wpisów.
5. Przy pierwszym uruchomieniu lokalnym uruchom serwer HTTP zgodnie z instrukcją, aby aktywować PWA i moduły. Przetwarzanie lokalne w statycznej aplikacji nie wymaga przesyłania plików na serwer.

## Testy i publikacja

`npm test` wykonuje testy obliczeń i przetwarzania danych. Testy interfejsu uruchomisz poleceniami `python3 -m pip install playwright==1.62.0`, `python3 -m playwright install chromium` oraz `python3 browser-test.py http://127.0.0.1:5173/` przy działającym serwerze. Vercel wykonuje testy jednostkowe przed budowaniem bramki i plików prywatnych. Stan połączenia z GitHubem i przepięcia hostingu opisuje PROJECT_STATE.md.

[Raport testów](RAPORT-TESTOW.md)


## Prywatna wersja Vercel

W projekcie Vercel ustaw dwie zmienne typu Secret dla produkcji i podglądów:

- `KOMBAJN_PASSWORD` — hasło właściciela, podane poza repozytorium.
- `KOMBAJN_SESSION_SECRET` — losowy sekret co najmniej 32 znaków (np. 48 losowych bajtów zapisanych w Base64URL).

`npm run build:vercel` tworzy Build Output API z jedną funkcją Node.js. Katalog publicznych plików jest pusty. Funkcja sprawdza sesję przy każdym żądaniu zasobu, w tym skryptów, manifestu i fontów. Weryfikacja hasła odbywa się po stronie serwera. Brak zmiennych zamyka aplikację.

Ciasteczko sesyjne ma podpis HMAC, flagi Secure, HttpOnly i SameSite=Strict. Wygasa po zamknięciu sesji przeglądarki lub po maksymalnie 12 godzinach. Pięć nieudanych prób powoduje blokadę na 10 minut. Licznik w aplikacji wykorzystuje podpisane ciasteczko i pamięć instancji; dodatkowy limit IP w Vercel WAF obejmuje żądania logowania na całej platformie. Do lokalnych testów używaj osobnych, tymczasowych danych zamiast sekretów produkcyjnych.

Przycisk „Zablokuj aplikację” usuwa ciasteczko sesji, wywołuje blokadę w otwartych kartach i usuwa cache projektu. Prywatny Service Worker nie zapisuje żadnych odpowiedzi. Kod jest nadal dostępny publicznie w repozytorium. Dane lokalne przeglądarki pozostają zapisane po blokadzie; ich eksport/import jest możliwy w ustawieniach aplikacji.

Dawne GitHub Pages zostało wyłączone. Jeśli masz wcześniej wyeksportowaną kopię JSON, przywróć ją po odblokowaniu nowej aplikacji. Przeglądarki oddzielają pamięć lokalną poszczególnych domen. Stara, wcześniej pobrana publiczna wersja PWA może pozostawać na urządzeniu; usuń ją z przeglądarki, jeśli już jej nie potrzebujesz.
