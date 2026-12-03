# Jelly – Partie-Analyse für chess.com

Eine statische Website, die deine chess.com Partien mit **Stockfish 18** (läuft komplett im Browser) analysiert –
ähnlich wie „Game Review“ auf chess.com.

## Funktionen

- chess.com Benutzername eingeben → Partien werden über die öffentliche chess.com API geladen (Filter nach Bullet/Blitz/Schnellschach/Täglich, ältere Monate nachladen)
- Alternativ: beliebige PGN einfügen
- Jeder Zug wird bewertet:
  **Brillant !!**, **Großartig !**, **Bester Zug ★**, **Exzellent**, **Gut**, **Theorie 📖**,
  **Ungenauigkeit ?!**, **Fehler ?**, **Verpasst ✕**, **Patzer ??**, **Erzwungen →**
- Genauigkeit (Accuracy) beider Spieler, Anzahl jeder Zugart, Eröffnungsname (ECO)
- Brett mit Bewertungsbalken, Pfeil für den besten Zug, Symbol am Zug, beste Fortsetzung
- Bewertungsgraph (klickbar), Tastatursteuerung: ← → Pos1 Ende, `F` = Brett drehen
- Drei Analysetiefen (12 / 15 / 18)

## Starten

Die Seite braucht nur einen einfachen Webserver (wegen Web-Worker/WASM, `file://` geht nicht):

```bash
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

Oder einfach per GitHub Pages / Netlify / Vercel als statische Seite hosten – kein Build-Schritt nötig.

## Als App installieren

Die Seite ist eine installierbare Web-App (PWA) mit App-Symbol, Vollbild und Offline-Start:

- **iPhone/iPad (Safari):** Teilen ⬆︎ → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü ⋮ → „App installieren“ (oder der Button im Banner)
- **PC (Chrome/Edge):** Installieren-Symbol in der Adressleiste

Wenn du App-Dateien änderst, erhöhe `VERSION` in `sw.js`, damit installierte Apps das Update laden.

## Wie die Bewertung funktioniert

Jede Stellung wird mit Stockfish (MultiPV 2) analysiert und in eine Gewinnwahrscheinlichkeit umgerechnet
(`50 + 50·(2/(1+e^(−0.00368·cp)) − 1)`). Entscheidend ist, wie viel Gewinnchance ein Zug verliert:

| Verlust an Gewinnchance | Bewertung |
|---|---|
| Engine-Zug | Bester Zug |
| < 2 % | Exzellent |
| < 5 % | Gut |
| < 10 % | Ungenauigkeit |
| < 20 % | Fehler |
| ≥ 20 % | Patzer |

Zusätzlich:
- **Brillant**: bester/fast bester Zug, der Material opfert (Figur hängt danach), ohne schlechter zu stehen
- **Großartig**: einziger guter Zug – der zweitbeste Zug wäre ≥ 15 % schlechter
- **Verpasst**: Gegner hat gerade einen Fehler gemacht, und du hast die Chance nicht genutzt
- **Theorie**: Stellung steht in der Eröffnungsdatenbank
- **Genauigkeit**: Formel wie bei lichess (gewichteter + harmonischer Mittelwert)

Die Regeln sind eine Annäherung – chess.com veröffentlicht seinen genauen Algorithmus nicht,
daher können einzelne Bewertungen abweichen.

## Aufbau

```
index.html          Seite
css/                Styles + Figuren (cburnett)
js/app.js           UI, chess.com API, Navigation
js/review.js        Bewertung & Zugklassifikation
js/engine.js        Stockfish-Worker (UCI)
js/board.js         Brett-Rendering
engine/             Stockfish.js 18 lite (WASM, GPLv3)
vendor/chess.js     chess.js (BSD-2)
data/openings.json  Eröffnungen aus lichess-org/chess-openings (CC0)
```

Nicht mit chess.com verbunden.
