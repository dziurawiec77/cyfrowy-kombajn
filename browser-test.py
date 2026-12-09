"""Run against the production build on localhost or the verified Pages URL."""
import argparse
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
    print("25/25 narzędzi Tekst, Informatyka i internet oraz Czas i organizacja; wspólny interfejs i offline: OK")
