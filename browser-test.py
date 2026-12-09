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
    print("8/8 narzędzi tekstowych, mobilny układ, ulubione, kopia, motyw, manifest i tryb offline: OK")
