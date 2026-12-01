# 1%everyday – jeden Tag 1 % besser

Ein Habit- & Life-Tracker im Stil eines Bullet-Journals: Konto erstellen, tägliche Aufgaben abhaken (✓ / ✗), Werte wie Schlaf oder Stimmung eintragen und die eigene Entwicklung in Diagrammen und Statistiken verfolgen.

## Funktionen

- **Konten** – Registrieren, Anmelden, Passwort ändern, Konto löschen.
- **Heute** – Checkliste der Tagesaufgaben, Fortschrittsring, Serien, Messwerte (Zahl mit +/−, Skala 1–5, Ja/Nein) und Tagesnotiz. Mit ‹ › auch vergangene Tage nachtragen.
- **Monat** – die Notizbuch-Seite: Raster Aufgaben × Tage, antippen schaltet leer → ✓ → ✗; Quote pro Aufgabe und Tag; Monatsdiagramme für jeden Messwert (z. B. Schlaf- und Stimmungs-Tracker).
- **Statistik** (7 / 30 / 90 / 365 Tage / alles)
  - Erfüllungsquote inkl. Vergleich zum Zeitraum davor, Tage über dem Tagesziel, aktuelle & beste Serie
  - Tägliche Erfüllung mit 7-Tage-Schnitt, **1 %-Kurve** (100 % erfüllt = +1 %, 0 % = −1 %)
  - Wochentags-Analyse, Aufgaben-Ranking mit Serien und letzten 14 Tagen, Jahres-Heatmap
  - Diagramm je Messwert mit Ø, Min, Max, Zielquote und Trend
  - **Zusammenhänge**: automatische Erkenntnisse („An Tagen mit Sport ist deine Stimmung …“) und frei wählbarer Vergleich zweier Werte (Streudiagramm, Korrelation r)
- **Einstellungen** – über 50 vorgefertigte Aufgaben in 7 Kategorien und 18 Messwerte per Klick an/aus, eigene Aufgaben und eigene Messwerte (Einheit, Bereich, Ziel, „besser wenn höher/niedriger“), Reihenfolge, Motto, Tagesziel, JSON-Export/-Import, Beispieldaten.

## Starten

```bash
npm start          # oder: node server.js
# → http://localhost:3000
```

Keine Abhängigkeiten, nur Node.js ≥ 18. Daten liegen in `data/` (änderbar mit `DATA_DIR=…`, Port mit `PORT=…`). Passwörter werden mit scrypt gehasht, die Sitzung läuft über ein HttpOnly-Cookie.

## Als Website veröffentlichen (GitHub Pages)

Der Ordner `docs/` ist eine fertige statische Website (installierbar als App auf dem Handy, funktioniert offline).
Auf GitHub: **Settings → Pages → Build and deployment → Branch** auswählen, Ordner **/docs**, speichern. Nach ca. einer Minute ist 1%everyday unter `https://<name>.github.io/<repo>/` erreichbar.
Alternativ den Inhalt von `docs/` in einen Unterordner einer bestehenden Pages-Seite kopieren, z. B. `habits/`.

**Ohne Server:** `docs/` lässt sich auch als statische Seite öffnen bzw. hosten (z. B. GitHub Pages). Dann läuft 1%everyday im *lokalen Modus*: Konten und Daten bleiben im Browser des Geräts, und es gibt ein Demo-Konto mit Beispieldaten.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `server.js` | HTTP-Server, Konten-API (`/api/register`, `/login`, `/logout`, `/me`, `/data`, `/password`, `/account`) und Auslieferung von `docs/` |
| `docs/app.js` | gesamte App: Ansichten, Katalog, Statistiken, SVG-Diagramme |
| `docs/style.css` | Notizbuch-Design, hell & dunkel, Handy-Layout |
