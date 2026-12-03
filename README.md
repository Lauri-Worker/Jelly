# Presentle – Materialien zu PowerPoint

<img src="public/logo.svg" width="96" alt="Presentle-Logo">

Web-App, die aus deinen Unterrichtsmaterialien eine fertige PowerPoint-Präsentation erstellt.

## So funktioniert's
1. **Materialien** hochladen: PDF, Word (.docx), PowerPoint (.pptx), Text/Markdown, HTML oder Bilder – oder Text einfügen.
2. **Fach** wählen (Mathe, Deutsch, Englisch, Bio, Chemie, Physik, Geschichte, … 20 Fächer) und Klassenstufe angeben.
3. **Design** wählen (8 Designs) – optional eigene Akzentfarbe, 16:9 oder 4:3, Schriftgröße.
4. **Anpassen**: Titel, Autor/in, Schule, Datum, Fußzeile, Logo, Folienanzahl, Sprache, Detailgrad, Tonfall,
   Agenda, Lernziele, Arbeitsauftrag, Quiz, Zusammenfassung, Quellen, Sprechernotizen, Foliennummern, freie Wünsche.
5. **Erstellen**: Vorschau ansehen, Texte direkt in der Vorschau bearbeiten, Folien verschieben/löschen,
   dann **PowerPoint herunterladen** (.pptx, bearbeitbar in PowerPoint, Keynote, Google Slides, LibreOffice).

## Online-Version (ohne Server)
`./scripts/build-web.sh` baut nach `dist-web/` eine Version, die komplett im Browser läuft
(als Claude-Artefakt: KI über das eigene Claude-Konto; als öffentliche Website: KI mit eigenem, kostenlosem
Gemini-Schlüssel aus Google AI Studio, der nur im Browser gespeichert wird – sonst Offline-Modus).

## Starten (Server-Version)
```bash
npm install
npm start          # http://localhost:3000
```

### KI-Modus (empfohlen)
Mit einem Anthropic-API-Schlüssel strukturiert Claude die Materialien didaktisch (passende Folientypen wie
Definition, Vergleich, Ablauf/Zeitleiste, Zitat, Quiz mit Lösungen, Sprechernotizen; Bilder werden passend eingebaut):
```bash
ANTHROPIC_API_KEY=sk-ant-... npm start
```
Ohne Schlüssel läuft die App im **Offline-Modus**: Die Folien werden regelbasiert aus Überschriften und Absätzen gebaut.

## Aufbau
- `server.js` – Express-Server und API (`/api/extract`, `/api/generate`, `/api/pptx`)
- `lib/extract.js` – Text/Bilder aus Dateien lesen
- `lib/ai.js` – KI-Generierung (Claude, strukturierte JSON-Ausgabe)
- `lib/fallback.js` – Offline-Generator
- `lib/pptx.js` – PowerPoint-Erzeugung (pptxgenjs)
- `lib/options.js` – Designs und Fächer (hier lassen sich neue hinzufügen)
- `public/` – Oberfläche
