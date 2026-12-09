# Cyfrowy Kombajn

Statyczna aplikacja z narzędziami w języku polskim. Operacje na treści plików i danych odbywają się na urządzeniu użytkownika.

[Stan projektu](PROJECT_STATE.md) · [Lista prac](TODO.md) · [Wznowienie](RESUME.md) · [Przybornik](https://dziurawiec77.github.io/przybornik/)

## Uruchomienie lokalne

Wymagany Node.js 22 lub nowszy oraz Python 3 do uruchomienia lokalnego serwera.

```bash
npm ci
npm test
npm run build
npm run dev
```

Otwórz http://127.0.0.1:5173/. Na GitHub Pages ta sama aplikacja korzysta z podkatalogu projektu.

## Dane i praca offline

Aplikacja przechowuje ustawienia, ulubione, historię i notatki w przeglądarce. W ustawieniach można pobrać i przywrócić kopię JSON. Po pierwszej wizycie katalog jest dostępny offline. Odwiedź narzędzie i wykonaj w nim operację online, aby jego moduły i biblioteki były dostępne także bez połączenia.

## Biblioteki

- Marked 16.4.2, MIT, [licencja](LICENSE-marked.md).
- DOMPurify 3.5.1, Apache-2.0, [licencja](LICENSE-dompurify.txt).
- QR Code Generator 2.0.4, MIT, [licencja](LICENSE-qrcode.txt).
- jsQR 1.4.0, Apache-2.0, [licencja](LICENSE-jsqr.txt).
- exifr 7.1.3, MIT, [licencja](LICENSE-exifr.txt).
- [Pochodzenie, aktualność i licencje danych geograficznych](DANE-GEOGRAFICZNE.md).
