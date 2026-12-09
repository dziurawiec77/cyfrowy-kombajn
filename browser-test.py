"""Run against the production build on localhost or the verified Pages URL."""
import argparse
import base64
import hashlib
import json
import os
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import struct
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED
import re
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--chromium")
parser.add_argument("--private", action="store_true", help="Test bramki i trybu prywatnego; hasło testowe z KOMBAJN_TEST_PASSWORD.")
parser.add_argument("--theme", choices=["light", "dark"], default="light")
parser.add_argument("--proxy", action="store_true", help="Użyj HTTPS_PROXY dla testu pod publicznym adresem.")
args = parser.parse_args()
base = args.url.rstrip("/") + "/"

def test_pdf(widths):
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"", b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    kids = []
    annot = b"<< /Type /Annot /Subtype /Link /Rect [20 40 60 60] /A << /S /URI /URI (https://example.test/) >> >>"
    for width in widths:
        page_id = len(objects) + 1
        kids.append(f"{page_id} 0 R")
        mark = f"0.9 0.1 0.2 rg 0 0 {width} 192 re f BT /F1 14 Tf 10 20 Td (PDF Test {width}) Tj ET"
        objects.extend([
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {width} 192] /Resources << /Font << /F1 3 0 R >> >> /Contents {page_id + 1} 0 R /Annots [{page_id + 2} 0 R] >>".encode(),
            f"<< /Length {len(mark)} >>\nstream\n{mark}\nendstream".encode(),
            annot,
        ])
    objects[1] = f"<< /Type /Pages /Count {len(widths)} /Kids [{' '.join(kids)}] >>".encode()
    output = bytearray(b"%PDF-1.7\n%\xff\xff\xff\xff\n")
    offsets = []
    for index, obj in enumerate(objects, 1):
        offsets.append(len(output))
        output += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(output)
    output += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    for offset in offsets:
        output += f"{offset:010d} 00000 n \n".encode()
    output += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(output)


def inspect_pdf(path):
    command = """
        import { readFileSync } from 'node:fs';
        import { PDFArray, PDFDocument, PDFName } from './vendor-pdf-lib.mjs';
        const document = await PDFDocument.load(readFileSync(process.argv[1]));
        console.log(JSON.stringify(document.getPages().map(page => ({
          width: Math.round(page.getWidth()), height: Math.round(page.getHeight()), rotation: page.getRotation().angle,
          annotations: page.node.lookupMaybe(PDFName.of('Annots'), PDFArray)?.size() ?? 0
        }))));
    """
    result = subprocess.run(["node", "--input-type=module", "-e", command, path],
        check=True, capture_output=True, text=True, cwd=Path(__file__).resolve().parent)
    return json.loads(result.stdout)


with sync_playwright() as pw:
    proxy = {"server": os.environ["HTTPS_PROXY"]} if args.proxy else None
    browser = pw.chromium.launch(executable_path=args.chromium or None, proxy=proxy)
    context = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
    page = context.new_page()
    errors = []
    external = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda request: external.append(request.url) if request.url.startswith("http") and not request.url.startswith(base) else None)
    page.goto(base)
    # Przy testach prywatnych nigdy nie odczytujemy ani nie wypisujemy hasła z serwera.
    def login(page, check_gate=False):
        if check_gate:
            expect(page.get_by_text("Prywatna strefa Maxi", exact=True)).to_be_visible()
            expect(page.locator(".tool-card")).to_have_count(0)
            for path in ["app.js", "catalog.js", "style.css", "sw.js", "manifest.webmanifest", "pdf.min.mjs", "icon-192.png", "pdf-assets/wasm/openjpeg.wasm"]:
                response = page.context.request.get(base + path)
                assert response.status == 401, (path, response.status)
                assert "no-store" in response.headers["cache-control"]
            gate_axe = Path(__file__).with_name("audit-axe.min.js").read_text(encoding="utf-8")
            for theme in ["light", "dark"]:
                page.get_by_role("button", name="Motyw " + ("jasny" if theme == "light" else "ciemny"), exact=True).click()
                expect(page.locator("html")).to_have_attribute("data-theme", theme)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.evaluate(gate_axe)
                assert page.evaluate("async () => (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>v.id)") == []
            page.get_by_label("Pokaż hasło").check()
            expect(page.locator("#password")).to_have_attribute("type", "text")
            page.get_by_label("Pokaż hasło").uncheck()
            expect(page.locator("#password")).to_have_attribute("type", "password")
        page.locator("#password").fill(os.environ["KOMBAJN_TEST_PASSWORD"])
        page.locator("#password").press("Enter")
        expect(page.get_by_role("searchbox")).to_be_visible(timeout=30000)
    if args.private:
        login(page, True)
        assert page.evaluate("fetch('/session', {cache:'no-store'}).then(r=>r.status)") == 204
    expect(page.get_by_role("heading", name=re.compile("Cyfrowy"))).to_be_visible()
    expect(page.get_by_role("searchbox")).to_be_visible()
    expect(page.locator(".tool-card")).to_have_count(54)
    expect(page.locator(".filters [data-category]")).to_have_count(8)
    slugs = page.locator(".tool-card h3 a").evaluate_all("links => links.map(link => link.hash)")
    assert len(set(slugs)) == 54
    assert page.evaluate("!Array.from(document.querySelector('main').childNodes).some(n=>n.nodeType===3 && ['null','undefined','false'].includes(n.textContent.trim()))")
    # Ikony zmieniają motyw, a wybór systemowy podąża za ustawieniem przeglądarki.
    page.get_by_role("button", name="Motyw systemowy", exact=True).click()
    page.emulate_media(color_scheme="dark")
    assert page.evaluate("getComputedStyle(document.documentElement).colorScheme") == "dark"
    page.emulate_media(color_scheme="light")
    assert page.evaluate("getComputedStyle(document.documentElement).colorScheme") == "light"
    page.get_by_role("button", name="Motyw " + ("jasny" if args.theme=="light" else "ciemny"), exact=True).click()
    expect(page.locator("html")).to_have_attribute("data-theme", args.theme)
    page.reload()
    expect(page.locator("html")).to_have_attribute("data-theme", args.theme)
    expect(page.locator(".tool-card")).to_have_count(54)
    for width in [320, 768, 1366, 390]:
        page.set_viewport_size({"width":width, "height":844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    page.keyboard.press("Tab")
    expect(page.get_by_role("link", name="Przejdź do treści")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("main")).to_be_focused()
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

    first_pdf = {"name": "pierwszy.pdf", "mimeType": "application/pdf", "buffer": test_pdf([256, 200])}
    second_pdf = {"name": "drugi.pdf", "mimeType": "application/pdf", "buffer": test_pdf([350])}

    tool("laczpdf")
    page.get_by_label("Pliki PDF do połączenia").set_input_files([first_pdf, second_pdf])
    page.get_by_role("button", name="drugi.pdf: przesuń w górę").click()
    page.get_by_role("button", name="Połącz PDF").click()
    with page.expect_download() as merged:
        page.get_by_role("button", name="Pobierz PDF").click()
    merged_pages = inspect_pdf(merged.value.path())
    assert [p["width"] for p in merged_pages] == [350, 256, 200]
    assert all(p["annotations"] == 0 for p in merged_pages)

    tool("dzielpdf")
    page.get_by_label("Plik PDF", exact=True).set_input_files(first_pdf)
    expect(page.get_by_text("Liczba stron: 2.")).to_be_visible()
    page.get_by_label("Strony lub zakresy").fill("2")
    page.get_by_role("button", name="Wyodrębnij strony").click()
    with page.expect_download() as split:
        page.get_by_role("button", name="Pobierz PDF").click()
    assert [p["width"] for p in inspect_pdf(split.value.path())] == [200]
    page.get_by_label("Wynik", exact=True).select_option("each")
    page.get_by_label("Strony lub zakresy").clear()
    page.get_by_role("button", name="Wyodrębnij strony").click()
    with page.expect_download() as pages_zip:
        page.get_by_role("button", name="Pobierz wszystkie jako ZIP").click()
    with ZipFile(pages_zip.value.path()) as archive:
        assert archive.namelist() == ["strona-1.pdf", "strona-2.pdf"]
        assert archive.testzip() is None

    tool("obrocpdf")
    page.get_by_label("Plik PDF", exact=True).set_input_files(first_pdf)
    page.get_by_label("Nowa kolejność wszystkich stron").fill("2,1")
    page.get_by_label("Numery oryginalnych stron do obrotu").fill("2")
    page.get_by_label("Obrót zgodnie z ruchem wskazówek zegara").select_option("90")
    page.get_by_role("button", name="Zapisz ułożenie i obrót").click()
    with page.expect_download() as rotated:
        page.get_by_role("button", name="Pobierz PDF").click()
    assert [(p["width"], p["rotation"]) for p in inspect_pdf(rotated.value.path())] == [(200, 90), (256, 0)]

    tool("fotopdf")
    page.get_by_label("Zdjęcia do PDF", exact=True).set_input_files([red, jpg])
    page.get_by_role("button", name="Utwórz PDF ze zdjęć").click()
    with page.expect_download() as photo_pdf:
        page.get_by_role("button", name="Pobierz PDF").click()
    assert len(inspect_pdf(photo_pdf.value.path())) == 2

    tool("pdfobrazy")
    page.get_by_label("Plik PDF").set_input_files(first_pdf)
    page.get_by_label("Strony lub zakresy").fill("2")
    page.get_by_label("Rozdzielczość (dpi)").fill("72")
    page.get_by_role("button", name="Konwertuj strony na obrazy").click()
    with page.expect_download() as raster:
        page.get_by_role("button", name="Pobierz strona-2.png").click()
    image = Path(raster.value.path()).read_bytes()
    assert image[:8] == b"\x89PNG\r\n\x1a\n"
    assert struct.unpack_from(">II", image, 16) == (200, 192)

    tool("zip")
    page.get_by_label("Pliki do archiwum").set_input_files([red, blue])
    page.get_by_role("button", name="Utwórz archiwum ZIP", exact=True).click()
    with page.expect_download() as zip_result:
        page.get_by_role("button", name="Pobierz archiwum ZIP").click()
    with ZipFile(zip_result.value.path()) as archive:
        assert archive.testzip() is None
        assert archive.read("niebieski.png") == blue["buffer"]
    external_zip = BytesIO()
    with ZipFile(external_zip, "w", ZIP_DEFLATED) as archive:
        archive.writestr("folder/żółć.txt", "Example metadata-free file")
    page.get_by_label("Archiwum do rozpakowania").set_input_files({"name":"zestaw.zip", "mimeType":"application/zip", "buffer":external_zip.getvalue()})
    page.get_by_role("button", name="Pokaż zawartość ZIP").click()
    with page.expect_download() as extracted:
        page.get_by_role("button", name="Pobierz folder/żółć.txt").click()
    assert Path(extracted.value.path()).read_text() == "Example metadata-free file"
    unsafe_zip = BytesIO()
    with ZipFile(unsafe_zip, "w", ZIP_DEFLATED) as archive:
        archive.writestr("../test.txt", "test")
    page.get_by_label("Archiwum do rozpakowania").set_input_files({"name":"wadliwy.zip", "mimeType":"application/zip", "buffer":unsafe_zip.getvalue()})
    page.get_by_role("button", name="Pokaż zawartość ZIP").click()
    expect(page.get_by_text(re.compile("niebezpieczną lub nieobsługiwaną nazwę"))).to_be_visible()

    tool("sha256")
    page.get_by_label("Pliki do sprawdzenia").set_input_files([red, blue])
    page.get_by_label("Oczekiwana suma SHA-256").fill(hashlib.sha256(red["buffer"]).hexdigest())
    page.get_by_role("button", name="Oblicz SHA-256").click()
    expect(page.get_by_role("row", name=re.compile(r"czerwony.png.*Zgodna"))).to_be_visible()
    expect(page.get_by_role("row", name=re.compile(r"niebieski.png.*Różna"))).to_be_visible()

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
    manifest = page.evaluate("async url => {const r=await fetch(url,{cache:'no-store'});return {ok:r.ok,data:await r.json(),cache:r.headers.get('cache-control')}}", base+"manifest.webmanifest")
    assert manifest["ok"] and manifest["data"]["scope"] == "./"
    for entry in manifest["data"]["icons"]:
        assert page.evaluate("url=>fetch(url,{cache:'no-store'}).then(r=>r.ok)", base+entry["src"])
    cdp = context.new_cdp_session(page)
    installability = cdp.send("Page.getInstallabilityErrors")
    assert installability["installabilityErrors"] == [], installability
    assert manifest["data"]["display"] == "standalone"
    parsed_manifest = cdp.send("Page.getAppManifest")["manifest"]
    assert parsed_manifest["id"] == parsed_manifest["startUrl"] == base
    assert parsed_manifest["scope"] == base
    if not args.private:
        page.get_by_role("button", name="Pobierz wszystkie narzędzia do pracy offline").click()
        expect(page.get_by_text("Wszystkie narzędzia są dostępne offline.")).to_be_visible(timeout=90000)
        context.set_offline(True)
        tool("notatnik")
        page.reload()
        expect(page.get_by_label("Twoja notatka")).to_have_value("Próba ą")
        tool("markdown")
        page.get_by_label("Tekst Markdown").fill("# Offline")
        page.get_by_role("button", name="Konwertuj i pokaż").click()
        expect(page.frame_locator("iframe").get_by_role("heading", name="Offline")).to_be_visible()
        tool("pdfobrazy")
        page.get_by_label("Plik PDF").set_input_files(second_pdf)
        page.get_by_label("Rozdzielczość (dpi)").fill("72")
        page.get_by_role("button", name="Konwertuj strony na obrazy").click()
        expect(page.get_by_role("button", name="Pobierz strona-1.png")).to_be_visible()
        assert errors == [], errors
        assert external == [], external
        context.set_offline(False)

    else:
        assert page.get_by_role("button", name="Pobierz wszystkie narzędzia do pracy offline").count() == 0
        assert page.evaluate("caches.keys()") == []
        assert "no-store" in manifest["cache"]

    # Audyt statycznie dostępnych formularzy we wszystkich narzędziach.
    axe = Path(__file__).with_name("audit-axe.min.js").read_text(encoding="utf-8")
    settings = {"runOnly": {"type": "tag", "values": ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]}}
    violations = []
    for theme in ["light", "dark"]:
        page.get_by_role("button", name="Motyw " + ("jasny" if theme == "light" else "ciemny"), exact=True).click()
        expect(page.locator("html")).to_have_attribute("data-theme", theme)
        for location in ["#katalog", "#ulubione", "#ustawienia"] + slugs:
            page.goto(base + location)
            expect(page.locator("main h1")).to_be_visible()
            if location.startswith("#narzedzie/"):
                expect(page.locator(".workspace")).to_be_visible()
                expect(page.get_by_text("Ładowanie narzędzia…", exact=True)).to_have_count(0)
                expect(page.get_by_text("Ładowanie lokalnego zbioru…", exact=True)).to_have_count(0)
            assert page.evaluate("!Array.from(document.querySelector('main').childNodes).some(n=>n.nodeType===3 && ['null','undefined','false'].includes(n.textContent.trim()))"), location
            page.evaluate(axe)
            result = page.evaluate("options => axe.run(options)", settings)
            violations.extend((location, item["id"], [node["target"] for node in item["nodes"]]) for item in result["violations"])
    assert not violations, violations
    assert not errors, errors
    assert not external, external
    if args.private:
        # Zablokowanie w jednej karcie blokuje także inne karty i bezpośrednie adresy.
        other = context.new_page()
        other.goto(base)
        expect(other.locator(".tool-card")).to_have_count(54)
        page.bring_to_front()
        page.get_by_role("button", name="Zablokuj aplikację").click()
        expect(page.get_by_text("Prywatna strefa Maxi")).to_be_visible(timeout=30000)
        other.bring_to_front()
        expect(other.get_by_text("Prywatna strefa Maxi")).to_be_visible(timeout=30000)
        expect(other.locator(".tool-card")).to_have_count(0, timeout=30000)
        assert context.request.get(base+"app.js").status == 401
        assert not any(c["name"] == "__Host-kombajn-session" for c in context.cookies())
        page.bring_to_front()
        login(page)
        expect(page.locator(".tool-card")).to_have_count(54)
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        context.set_offline(True)
        expect(page.locator("main")).not_to_be_visible()
        page.reload()
        expect(page.get_by_text(re.compile("Aplikacja jest zablokowana"))).to_be_visible()
        assert page.locator(".tool-card").count() == 0
        context.set_offline(False)
        page.goto(base)
        expect(page.get_by_role("button", name="Zablokuj aplikację")).to_be_visible()
        page.get_by_role("button", name="Zablokuj aplikację").click()
        expect(page.get_by_text("Prywatna strefa Maxi")).to_be_visible()
    browser.close()
    print("54/54, 4 szerokości, 114 widoków axe (jasny i ciemny), PWA, " +
          ("bramka, sesja, blokada między kartami i ochrona offline: OK" if args.private else "tryb publiczny i offline: OK"))

    if os.environ.get("GITHUB_ACTIONS") == "true" and not args.chromium:
        # Pełny Chromium obsługuje instalację PWA. Profil jest jednorazowy.
        with TemporaryDirectory(prefix="kombajn-pwa-") as profile:
            installed = pw.chromium.launch_persistent_context(profile, headless=True, channel="chromium")
            try:
                first_page = installed.pages[0]
                first_page.goto(base)
                if args.private: login(first_page)
                first_page.evaluate("navigator.serviceWorker.ready")
                first_page.wait_for_function("navigator.serviceWorker.controller !== null")
                session = installed.new_cdp_session(first_page)
                app_id = session.send("Page.getAppManifest")["manifest"]["id"]
                session.send("PWA.install", {"manifestId": app_id, "installUrlOrBundleUrl": base})
                session.send("PWA.getOsAppState", {"manifestId": app_id})
                launched = session.send("PWA.launch", {"manifestId": app_id})
                assert launched["targetId"]
                print("Instalacja i uruchomienie PWA w osobnym profilu Chromium: OK")
            finally:
                installed.close()
