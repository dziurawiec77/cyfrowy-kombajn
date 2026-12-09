"""Run against the production build on localhost or the verified Pages URL."""
import argparse
import base64
import re
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chromium or None)
    context = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
    page = context.new_page()
    errors = []
    external = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda request: external.append(request.url) if request.url.startswith("http") and not request.url.startswith(base) else None)
    page.goto(base)
    expect(page.get_by_role("heading", name=re.compile("Cyfrowy"))).to_be_visible()
    expect(page.get_by_role("searchbox")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("searchbox").fill("wielkosc liter")
    expect(page.locator(".tool-card")).to_have_count(1)
    page.get_by_role("button", name=re.compile("Dodaj do ulubionych")).click()
    page.get_by_role("link", name="Ulubione", exact=True).click()
    expect(page.get_by_role("heading", name="Wielkość liter")).to_be_visible()

    def tool(path):
        page.goto(base + "#narzedzie/" + path)
        expect(page.locator(".workspace")).to_be_visible()

    tool("licznik")
    page.get_by_label("Tekst", exact=True).fill("Łódź. Żółć!")
    page.get_by_role("button", name="Policz").click()
    expect(page.get_by_role("row", name="Słowa 2")).to_be_visible()

    tool("litery")
    page.get_by_label("Tekst", exact=True).fill("łódź")
    page.get_by_label("Sposób zapisu").select_option("upper")
    page.get_by_role("button", name="Zmień zapis").click()
    expect(page.get_by_label("Wynik")).to_have_value("ŁÓDŹ")

    tool("porzadki")
    page.get_by_label("Tekst", exact=True).fill("  Żółć   żółć \n\n Żółć ")
    page.get_by_label("Usuń sąsiadujące powtórzenia słów").check()
    page.get_by_label("Usuń puste wiersze").check()
    page.get_by_label("Usuń powtórzone wiersze").check()
    page.get_by_role("button", name="Uporządkuj").click()
    expect(page.get_by_label("Wynik")).to_have_value("Żółć")

    tool("sortowanie")
    page.get_by_label("Tekst", exact=True).fill("a 10\na 2")
    page.get_by_role("button", name="Sortuj").click()
    expect(page.get_by_label("Wynik")).to_have_value("a 2\na 10")

    tool("roznice")
    page.get_by_label("Pierwsza wersja").fill("a\nb")
    page.get_by_label("Druga wersja").fill("a\nc")
    page.get_by_role("button", name="Porównaj").click()
    expect(page.get_by_text("Dodane wiersze: 1. Usunięte wiersze: 1.")).to_be_visible()
    expect(page.locator(".diff .added")).to_have_text("+ c")

    tool("notatnik")
    page.get_by_label("Twoja notatka").fill("Próba ą")
    page.reload()
    expect(page.get_by_label("Twoja notatka")).to_have_value("Próba ą")
    with page.expect_download() as downloaded:
        page.get_by_role("button", name="Pobierz notatkę").click()
    with open(downloaded.value.path(), encoding="utf-8") as file:
        assert file.read() == "Próba ą"

    tool("markdown")
    page.get_by_label("Tekst Markdown").fill("# Próba\n\n**pogrubienie**\n\n<img src='https://example.test/1' onerror='alert(1)'>\n\n<script>window.problem=1</script>")
    page.get_by_role("button", name="Konwertuj i pokaż").click()
    preview = page.frame_locator("iframe[title='Podgląd dokumentu Markdown']")
    expect(preview.get_by_role("heading", name="Próba")).to_be_visible()
    expect(preview.locator("strong")).to_have_text("pogrubienie")
    assert "<img" not in page.get_by_label("Wynik").input_value()
    assert "<script" not in page.get_by_label("Wynik").input_value()

    tool("zamiana")
    page.get_by_label("Tekst", exact=True).fill("ŁÓDŹ łódź")
    page.get_by_label("Szukany tekst").fill("łódź")
    page.get_by_label("Zamień na").fill("$&")
    page.get_by_role("button", name="Znajdź i zamień").click()
    expect(page.get_by_label("Wynik")).to_have_value("$& $&")
    page.get_by_label("Szukany tekst").clear()
    page.get_by_role("button", name="Znajdź i zamień").click()
    expect(page.get_by_text("Wpisz szukany tekst.")).to_be_visible()

    tool("qr")
    page.get_by_label("Treść do zakodowania").fill("Test QR: łódź 123")
    page.get_by_role("button", name="Generuj QR").click()
    with page.expect_download() as qr_picked:
        page.get_by_role("button", name="Pobierz kod QR").click()
    page.get_by_label("Zdjęcie kodu (.jpg, .png, .webp)").set_input_files(qr_picked.value.path())
    page.get_by_role("button", name="Odczytaj QR").click()
    expect(page.get_by_label("Wynik")).to_have_value("Test QR: łódź 123")

    tool("uuid")
    page.get_by_label("Liczba identyfikatorów").fill("3")
    page.get_by_role("button", name="Generuj UUID").click()
    identifiers = page.get_by_label("Wynik")
    expect(identifiers).to_have_value(re.compile(r"^[0-9a-f]{8}-.+", re.S))
    values = identifiers.input_value().splitlines()
    assert len(set(values)) == 3 and all(re.fullmatch(r"[a-f0-9]{8}(?:-[a-f0-9]{4})-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}", x) for x in values)

    tool("json")
    page.get_by_label("Edytor JSON").fill('{"ogromna":9007199254740993,"lista":[]}')
    page.get_by_role("button", name="Sprawdź i sformatuj").click()
    expect(page.get_by_label("Wynik")).to_have_value(re.compile(r'9007199254740993,\n'))
    page.get_by_label("Edytor JSON").fill("{")
    page.get_by_role("button", name="Sprawdź i sformatuj").click()
    expect(page.get_by_text(re.compile("Błąd składni JSON"))).to_be_visible()

    tool("base64")
    page.get_by_label("Tekst lub Base64").fill("łódź")
    page.get_by_role("button", name="Konwertuj").click()
    expect(page.get_by_label("Wynik")).to_have_value("xYLDs2TFug==")

    tool("systemy")
    page.get_by_label("Liczba całkowita").fill("255")
    page.get_by_role("button", name="Przelicz").click()
    expect(page.get_by_role("row", name="HEX FF")).to_be_visible()

    tool("cidr")
    page.get_by_label("IPv4 z prefiksem CIDR").fill("192.168.1.73/26")
    page.get_by_role("button", name="Oblicz podsieć").click()
    expect(page.get_by_role("row", name="Maska 255.255.255.192")).to_be_visible()

    tool("url")
    page.get_by_label("Pełny adres URL").fill("https://example.test/strona?klucz=%C5%82#czesc")
    page.get_by_role("button", name="Przeanalizuj").click()
    expect(page.get_by_role("row", name="klucz ł")).to_be_visible()

    tool("pobieranie")
    page.get_by_role("button", name="Oblicz czas").click()
    expect(page.get_by_text(re.compile("Szacowany czas: 80 s"))).to_be_visible()

    tool("logi")
    page.get_by_label("Plik CSV lub TSV").set_input_files({
        "name": "hwinfo-format.csv", "mimeType": "text/csv",
        "buffer": "Date;Time;CPU [°C]\r\n09.12.2026;01:06:01;19,5\r\n09.12.2026;01:06:02;20,5".encode("utf-8-sig")
    })
    page.get_by_role("button", name="Analizuj log").click()
    expect(page.get_by_role("row", name="CPU [°C] 19,5 20,5 20 2")).to_be_visible()
    expect(page.get_by_role("img", name="Wykres: CPU [°C]")).to_be_visible()
    page.get_by_label("Plik CSV lub TSV").set_input_files({
        "name": "aida64-format.csv", "mimeType": "text/csv",
        "buffer": 'Date,Time,"CPU [°C]",Fan [RPM]\r\n2026-12-09,01:06:01,54,1120\r\n2026-12-09,01:06:02,62,1320'.encode("cp1252")
    })
    page.get_by_label("Kodowanie pliku").select_option("windows-1252")
    page.get_by_role("button", name="Analizuj log").click()
    expect(page.get_by_role("row", name=re.compile(r"Fan \[RPM\] 1.?120 1.?320 1.?220 2"))).to_be_visible()

    tool("katalogi")
    page.get_by_role("button", name="Utwórz strukturę").click()
    expect(page.get_by_label("Wynik")).to_have_value(re.compile(r"src/.*index.js", re.S))
    with page.expect_download() as structure:
        page.get_by_role("button", name="Pobierz ścieżki JSON").click()
    assert "src/index.js" in open(structure.value.path(), encoding="utf-8").read()

    tool("wiek")
    page.get_by_label("Data urodzenia lub początkowa").fill("2000-02-29")
    page.get_by_label("Data końcowa").fill("2021-02-28")
    page.get_by_role("button", name="Oblicz różnicę").click()
    expect(page.get_by_role("row", name="Pełne lata 21")).to_be_visible()

    tool("robocze")
    page.get_by_label("Data początkowa").fill("2026-12-24")
    page.get_by_label("Data końcowa").fill("2026-12-24")
    page.get_by_role("button", name="Policz dni robocze").click()
    expect(page.get_by_role("row", name="Dni robocze 0")).to_be_visible()

    tool("zegar")
    page.get_by_role("button", name="Start").click()
    expect(page.get_by_role("button", name="Pauza")).to_be_enabled()
    page.get_by_role("button", name="Pauza").click()
    page.get_by_role("button", name="Resetuj").click()
    expect(page.get_by_label("Aktualny czas")).to_have_text("00:00:00,00")
    page.get_by_label("Tryb").select_option("timer")
    page.get_by_label("Minuty").fill("0")
    page.get_by_label("Sekundy").fill("1")
    page.get_by_role("button", name="Start").click()
    expect(page.get_by_text("Minutnik zakończył odliczanie.")).to_be_visible()

    tool("odliczanie")
    page.get_by_label("Data i godzina").fill("2020-01-01T10:00")
    page.get_by_role("button", name="Uruchom odliczanie").click()
    expect(page.get_by_text("Wybrany termin minął.")).to_be_visible()

    tool("zadania")
    page.get_by_label("Nowe zadanie").fill("Przetestuj zadania")
    page.get_by_role("button", name="Dodaj zadanie").click()
    page.get_by_role("checkbox", name="Przetestuj zadania").check()
    page.reload()
    expect(page.get_by_role("checkbox", name="Przetestuj zadania")).to_be_checked()

    tool("losowanie")
    page.get_by_label("Opcje (jedna w wierszu)").fill("Łódź\nInowrocław")
    page.get_by_role("button", name="Zakręć kołem i wylosuj").click()
    expect(page.get_by_text(re.compile("Wynik losowania: (Łódź|Inowrocław)"))).to_be_visible()

    tool("lista")
    page.get_by_label("Pozycje listy, każda w osobnym wierszu").fill("Rozdział 1\nRozdział 2")
    page.get_by_role("button", name="Utwórz listę kontrolną").click()
    page.get_by_role("checkbox", name="Rozdział 1").check()
    with page.expect_download() as checklist:
        page.get_by_role("button", name="Pobierz Markdown").click()
    assert open(checklist.value.path(), encoding="utf-8").read().splitlines() == ["- [x] Rozdział 1", "- [ ] Rozdział 2"]

    tool("panstwa")
    page.get_by_role("button", name="Porównaj", exact=True).click()
    expect(page.get_by_role("columnheader", name="Polska")).to_be_visible()
    expect(page.get_by_role("row", name=re.compile("Ludność 36.?559.?233"))).to_be_visible()
    page.get_by_label("Drugie państwo lub terytorium").select_option("AQ")
    page.get_by_role("button", name="Porównaj", exact=True).click()
    expect(page.get_by_role("row", name=re.compile("Ludność.*Brak danych"))).to_be_visible()

    tool("flagi")
    page.get_by_label("Szukaj nazwy, stolicy lub kodu").fill("Portugalia")
    page.get_by_role("button", name="Pokaż dane kraju").click()
    flag = page.get_by_role("img", name="Flaga: Portugalia")
    expect(flag).to_be_visible()
    assert flag.evaluate("image => image.complete && image.naturalWidth > 0")
    expect(page.get_by_role("row", name="Kod 3-literowy PRT")).to_be_visible()

    tool("odleglosc")
    for label, value in [("Szerokość punktu A", "0"), ("Długość punktu A", "0"), ("Szerokość punktu B", "0"), ("Długość punktu B", "1")]:
        page.get_by_label(label).fill(value)
    page.get_by_role("button", name="Oblicz odległość").click()
    expect(page.get_by_role("row", name="Kilometry 111,195")).to_be_visible()

    tool("wspolrzedne")
    page.get_by_label("Szerokość geograficzna").fill("52° 13′ 48″ N")
    page.get_by_label("Długość geograficzna").fill("21,5")
    page.get_by_role("button", name="Przelicz współrzędne").click()
    expect(page.get_by_role("row", name=re.compile("Długość 21,5° 21° 30′"))).to_be_visible()

    tool("gestosc")
    page.get_by_label("Liczba ludności").fill("360")
    page.get_by_label("Powierzchnia w km²").fill("2,5")
    page.get_by_role("button", name="Oblicz gęstość").click()
    expect(page.get_by_text("Gęstość: 144 os./km².")).to_be_visible()

    tool("opisowa")
    page.get_by_label("Dane liczbowe").fill("1,5; 2,5; 3,5; 4,5")
    page.get_by_role("button", name="Oblicz statystyki").click()
    expect(page.get_by_role("row", name="Średnia 3", exact=True)).to_be_visible()

    tool("korelacja")
    page.get_by_label("Zmienna X").fill("1; 2; 3")
    page.get_by_label("Zmienna Y").fill("3; 2; 1")
    page.get_by_role("button", name="Oblicz korelacje").click()
    expect(page.get_by_role("row", name="Spearman ρ -1")).to_be_visible()

    tool("liczebnosc")
    page.get_by_role("button", name="Oblicz liczebność").click()
    expect(page.get_by_role("row", name="Minimalna liczebność 385")).to_be_visible()

    tool("ufnosc")
    page.get_by_label("Pomiary próby").fill("1;2;3;4;5")
    page.get_by_role("button", name="Wyznacz przedział").click()
    expect(page.get_by_role("row", name="Dolna granica 1,036757")).to_be_visible()
    page.get_by_label("Przedział dla").select_option("proportion")
    page.get_by_label("Liczba sukcesów").fill("0")
    page.get_by_label("Liczba prób").fill("10")
    page.get_by_role("button", name="Wyznacz przedział").click()
    expect(page.get_by_role("row", name="Górna granica 27,75328%")).to_be_visible()

    tool("chi2")
    page.get_by_label("Tabela liczebności (wiersze i średniki)").fill("10;20\n20;10")
    page.get_by_role("button", name="Oblicz test χ²").click()
    expect(page.get_by_role("row", name="Stopnie swobody 1")).to_be_visible()
    expect(page.get_by_text(re.compile("odrzucono hipotezę zerową"))).to_be_visible()

    tool("wykrescsv")
    page.get_by_label("Lub wklej dane CSV").fill("Grupa;Dochód\nA;30,5\nB;32")
    page.get_by_role("button", name="Utwórz tabelę i wykres").click()
    expect(page.get_by_role("row", name="A 30,5")).to_be_visible()
    page.get_by_label("Rodzaj wykresu").select_option("bar")
    expect(page.locator("svg.data-chart rect")).to_have_count(2)

    tool("oceny")
    page.get_by_label("Ocena i waga w każdym wierszu").fill("3;1\n5;2")
    page.get_by_role("button", name="Oblicz średnią ważoną").click()
    expect(page.get_by_role("row", name="Średnia ważona 4,333333")).to_be_visible()

    tool("apa")
    page.get_by_label("Autorzy w zapisie APA (rozdziel średnikiem)").fill("Kowalski, A.")
    page.get_by_label("Tytuł źródła").fill("Materiały przykładowe do testu")
    page.get_by_label("Wydawca / czasopismo / nazwa serwisu").fill("Wydawca testowy")
    page.get_by_role("button", name="Dodaj do bibliografii").click()
    expect(page.get_by_text(re.compile(r"Kowalski, A. \(n.d.\)."))).to_be_visible()
    expect(page.locator(".bibliography i")).to_have_text("Materiały przykładowe do testu")

    tool("csvjson")
    page.get_by_label("Lub wklej dane CSV").fill("A;B\n1;ż")
    page.get_by_role("button", name="Konwertuj dane").click()
    expect(page.get_by_label("Wynik")).to_have_value(re.compile(r'"A":"1","B":"ż"'))
    page.get_by_label("Kierunek").select_option("to-csv")
    page.get_by_label("Wklej tablicę obiektów JSON").fill('[{"A":"=1+1","B":"ż"}]')
    page.get_by_role("button", name="Konwertuj dane").click()
    expect(page.get_by_label("Wynik")).to_have_value("A;B\n'=1+1;ż")

    tool("fiszki")
    page.get_by_label("Nazwa zestawu").fill("Próba")
    page.get_by_role("button", name="Utwórz zestaw").click()
    page.get_by_label("Przód fiszki").fill("Pytanie testowe")
    page.get_by_label("Tył fiszki").fill("Odpowiedź testowa")
    page.get_by_role("button", name="Dodaj fiszkę").click()
    page.get_by_role("button", name="Odwróć").click()
    expect(page.get_by_text("Odpowiedź testowa", exact=True)).to_be_visible()
    with page.expect_download() as cards:
        page.get_by_role("button", name="Pobierz zestawy").click()
    page.get_by_label("Import zestawów (.json)").set_input_files(cards.value.path())
    page.get_by_role("button", name="Dodaj zestawy z pliku").click()
    expect(page.get_by_text("Importowane zestawy: 1.")).to_be_visible()

    red = {"name": "czerwony.png", "mimeType": "image/png", "buffer": base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAFUlEQVR4nGP8z0AaYCJR/aiGEaMBAGavARexRZOyAAAAAElFTkSuQmCC")}
    blue = {"name": "niebieski.png", "mimeType": "image/png", "buffer": base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAAF0lEQVR4nGNkYPjPQApgIkn1qIYRpAEAZLEBF1xzSw4AAAAASUVORK5CYII=")}
    jpg = {"name": "exif.jpg", "mimeType": "image/jpeg", "buffer": base64.b64decode("/9j/4AAQSkZJRgABAQAAAQABAAD/4QBQRXhpZgAATU0AKgAAAAgAAgEPAAIAAAASAAAAJgEQAAIAAAAPAAAAOAAAAABUZXN0b3d5IHByb2R1Y2VudABLb21iYWpuIFRlc3QgMQAA/9sAQwAIBgYHBgUIBwcHCQkICgwUDQwLCwwZEhMPFB0aHx4dGhwcICQuJyAiLCMcHCg3KSwwMTQ0NB8nOT04MjwuMzQy/9sAQwEJCQkMCwwYDQ0YMiEcITIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIy/8AAEQgADAAQAwEiAAIRAQMRAf/EAB8AAAEFAQEBAQEBAAAAAAAAAAABAgMEBQYHCAkKC//EALUQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+v/EAB8BAAMBAQEBAQEBAQEAAAAAAAABAgMEBQYHCAkKC//EALURAAIBAgQEAwQHBQQEAAECdwABAgMRBAUhMQYSQVEHYXETIjKBCBRCkaGxwQkjM1LwFWJy0QoWJDThJfEXGBkaJicoKSo1Njc4OTpDREVGR0hJSlNUVVZXWFlaY2RlZmdoaWpzdHV2d3h5eoKDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uLj5OXm5+jp6vLz9PX29/j5+v/aAAwDAQACEQMRAD8A7KiiitjI/9k=")}

    tool("konwersja")
    page.get_by_label("Plik graficzny", exact=True).set_input_files(red)
    page.get_by_label("Format wyniku").select_option("webp")
    page.get_by_role("button", name="Konwertuj obraz").click()
    with page.expect_download() as converted:
        page.get_by_role("button", name="Pobierz obraz").click()
    assert open(converted.value.path(), "rb").read()[8:12] == b"WEBP"
    page.get_by_label("Format wyniku").select_option("jpg")
    page.get_by_role("button", name="Konwertuj obraz").click()
    with page.expect_download() as jpeg:
        page.get_by_role("button", name="Pobierz obraz").click()
    assert open(jpeg.value.path(), "rb").read(2) == b"\xff\xd8"

    tool("przytnij")
    page.get_by_label("Plik graficzny").set_input_files(red)
    page.get_by_label("Początek X (px)").fill("3")
    page.get_by_label("Szerokość kadru (px)").fill("6")
    page.get_by_label("Szerokość wyniku (px)").fill("12")
    page.get_by_role("button", name="Przytnij lub przeskaluj").click()
    expect(page.get_by_text("12 × 24 px")).to_be_visible()
    page.get_by_label("Początek X (px)").fill("99")
    page.get_by_role("button", name="Przytnij lub przeskaluj").click()
    expect(page.get_by_text(re.compile("wewnątrz pliku"))).to_be_visible()

    tool("kolaz")
    page.get_by_label("Pliki graficzne").set_input_files([red, blue])
    page.get_by_label("Bok kafelka (px)").fill("100")
    page.get_by_role("button", name="Utwórz kolaż").click()
    expect(page.get_by_text("236 × 124 px")).to_be_visible()

    tool("znak")
    page.get_by_label("Plik graficzny").set_input_files(red)
    page.get_by_label("Treść znaku wodnego").fill("K")
    page.get_by_label("Rozmiar (% krótszego boku)").fill("45")
    page.get_by_role("button", name="Dodaj znak wodny").click()
    with page.expect_download() as watermarked:
        page.get_by_role("button", name="Pobierz obraz").click()
    assert open(watermarked.value.path(), "rb").read() != red["buffer"]

    tool("exif")
    page.get_by_label("Plik graficzny").set_input_files(jpg)
    page.get_by_role("button", name="Odczytaj EXIF").click()
    expect(page.get_by_role("row", name="Model Kombajn Test 1")).to_be_visible()
    page.get_by_label("Plik graficzny").set_input_files(red)
    page.get_by_role("button", name="Odczytaj EXIF").click()
    expect(page.get_by_text("W obrazie nie znaleziono danych EXIF.")).to_be_visible()

    tool("palety")
    page.get_by_label("Harmonia").select_option("triad")
    expect(page.locator(".palette-card")).to_have_count(5)
    with page.expect_download() as colors:
        page.get_by_role("button", name="Pobierz paletę CSS").click()
    assert "--kolor-5" in open(colors.value.path(), encoding="utf-8").read()

    tool("kolory")
    page.get_by_label("Plik graficzny").set_input_files(blue)
    page.get_by_role("button", name="Wczytaj obraz").click()
    page.get_by_label("Współrzędna X").fill("15")
    page.get_by_label("Współrzędna Y").fill("11")
    page.get_by_role("button", name="Pobierz kolor piksela").click()
    expect(page.get_by_text(re.compile(r"#0000FF · RGB\(0, 0, 255\)"))).to_be_visible()
    page.get_by_label("Współrzędna X").fill("16")
    page.get_by_role("button", name="Pobierz kolor piksela").click()
    expect(page.get_by_text(re.compile("poprawne współrzędne"))).to_be_visible()

    page.get_by_role("link", name="Ustawienia", exact=True).click()
    page.get_by_label("Motyw", exact=True).select_option("dark")
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")
    with page.expect_download() as backup:
        page.get_by_role("button", name="Pobierz kopię danych").click()
    page.get_by_label("Motyw", exact=True).select_option("light")
    page.get_by_label("Kopia danych (.json)").set_input_files(backup.value.path())
    page.once("dialog", lambda dialog: dialog.accept())
    page.get_by_role("button", name="Przywróć dane z kopii").click()
    expect(page.locator("html")).to_have_attribute("data-theme", "dark")

    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    manifest = context.request.get(base + "manifest.webmanifest")
    assert manifest.ok and manifest.json()["scope"] == "./"
    for entry in manifest.json()["icons"]:
        assert context.request.get(base + entry["src"]).ok
    context.set_offline(True)
    tool("notatnik")
    page.reload()
    expect(page.get_by_label("Twoja notatka")).to_have_value("Próba ą")
    tool("markdown")
    page.get_by_label("Tekst Markdown").fill("# Offline")
    page.get_by_role("button", name="Konwertuj i pokaż").click()
    expect(page.frame_locator("iframe").get_by_role("heading", name="Offline")).to_be_visible()
    assert errors == [], errors
    assert external == [], external
    browser.close()
    print("47/47 narzędzi w sześciu kategoriach; wspólny interfejs i offline: OK")
