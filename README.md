# Kartenschatz

Eigenständige Web-App zum **Scannen von Sammelkarten (Pokémon TCG)** – unabhängig von allen anderen Websites in diesem Repository (die liegen auf ihren eigenen Branches und wurden nicht verändert).

## So funktioniert's

1. **Kamera-Button** antippen und eine Karte in den Rahmen halten.
2. Die App liest Name und Sammlernummer (z. B. `025/198`) per Texterkennung direkt auf dem Gerät, sucht die Karte und zeigt den Preis an (**„+0,18 €"**). Der Gesamtwert oben zählt mit, die Karten sammeln sich unten als Vorschaubilder.
3. Einfach die nächste Karte hinhalten. Der **Auslöser** erzwingt einen Scan (auch für ein zweites Exemplar derselben Karte).
4. **Binder-Modus**: eine ganze 3×3-Binderseite einpassen und auslösen – alle 9 Karten werden gelesen.
5. **„N Karten prüfen"** → Raster mit Namen und Preisen. Antippen, um eine andere Version (anderes Set) zu wählen oder die Karte zu entfernen.
6. **„N Karten speichern"** → Sammlung auswählen (Meine Karten, Bulk, Heilige Grale, … oder neue anlegen).
7. Startseite: Gesamtwert, Sammlungen, Suche, Sortierung, Kartendetails mit Cardmarket-/TCGplayer-Preis.

Nicht erkannt? „Manuell suchen" (z. B. `Glurak 4/102` oder `Charizard 4/102`).

## Technik

- Reines HTML/CSS/JS, kein Build, kein Server, kein Login.
- Texterkennung: [Tesseract.js](https://github.com/naptha/tesseract.js) (wird beim ersten Scan vom CDN geladen, danach gecacht).
- Kartendaten & Preise: [TCGdex](https://tcgdex.dev) – kostenlos, ohne Schlüssel, deutsche und englische Karten (Cardmarket in €, TCGplayer in $ – umschaltbar in den Einstellungen).
- Pokémon-Namen (deutsch/englisch) für die Erkennung: `data/names.json` aus dem MIT-lizenzierten Paket [pokemon](https://github.com/sindresorhus/pokemon).
- Sammlung wird lokal im Browser gespeichert (Export/Import als JSON in den Einstellungen).
- Installierbar als App (PWA) – „Zum Home-Bildschirm hinzufügen".

## Veröffentlichen

Die Kamera braucht **HTTPS**. Am einfachsten über GitHub Pages:
*Settings → Pages → Branch* `claude/vigilant-pasteur-7h1z1r`, Ordner `/ (root)`.

Lokal testen: `python3 -m http.server 8000` und `http://localhost:8000` öffnen (localhost gilt als sicher).

Fanprojekt, nicht verbunden mit Nintendo, The Pokémon Company oder Game Freak.
