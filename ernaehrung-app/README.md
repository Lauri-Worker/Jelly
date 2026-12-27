# Tellerruh (Arbeitstitel)

Ruhiges Ernährungstagebuch für Erwachsene. Hauptplattform ist der Browser. iOS und
Android sind aus derselben Codebasis möglich (Expo, TypeScript). Das Projekt ist eigenständig: eigenes Design, eigene Texte, keine gemeinsamen Dateien
mit anderen Projekten.

## Starten

```bash
npm install
npm run web        # im Browser
npm run build:web  # fertige Website in dist/, startet auch offline
npm start          # QR-Code für das Handy
npm test && npm run typecheck && npm run lint
```

## Aufbau

- `src/domain`: Fachlogik und Grenzwerte, ohne Oberfläche, mit Tests
- `src/data`: Open Food Facts und Barcode-Leser
- `src/state`: Profil, Tagebuch und Lebensmittel laden, speichern, löschen
- `src/i18n`: alle Texte; eine neue Sprache braucht dieselben Schlüssel wie `de.ts`
- `src/ui`: Farben, Bausteine, Logo, Illustration
- `src/app`: Screens (Expo Router)
- `scripts/offline.mjs`: Service Worker für den Web-Build
- `docs/grenzwerte.md`: Grenzwerte mit Quellen, **zur Prüfung**

## Stand

- [x] 1. Onboarding
- [x] 2. Tagesziel mit Kalorien und Nährstoffen
- [x] 3. Tagebuch, offline nutzbar (Abgleich folgt mit dem Konto)
- [x] 4. Lebensmittel: Suche, Barcode, eigene Einträge, Favoriten, zuletzt verwendet, Portionen
- [ ] 5. Wasser
- [ ] 6. Gewicht
- [ ] 7. Rezepte
- [ ] Konto und Synchronisierung (Supabase mit Row Level Security), Datenexport

## Lebensmitteldaten

Produkte kommen von [Open Food Facts](https://world.openfoodfacts.org), Lizenz
[ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Quelle und Lizenz stehen bei Treffern und Produkten.
Gesucht wird nur auf Knopfdruck, weil dort etwa zehn Suchen pro Minute erlaubt sind. Produkte ohne Kalorien
oder mit unmöglichen Werten werden nicht übernommen. Vor dem Start klären: Pflichten der ODbL, wenn eigene und
übernommene Daten später gemeinsam in einer Datenbank liegen.

## Datenschutz

An Open Food Facts gehen nur Suchbegriff oder Barcode-Nummer und technisch bedingt die IP-Adresse. Das Kamerabild
bleibt auf dem Gerät. Der Barcode-Leser wird mitgeliefert und nicht von einem fremden Server geladen.

Profil, Tagebuch und Lebensmittel liegen nur auf dem Gerät, ohne zusätzliche Verschlüsselung durch die App. Android-Backups
sind abgeschaltet. Vor der Einwilligung wird nichts gespeichert. Sobald Daten an Supabase gehen,
braucht es einen neuen Einwilligungstext und eine höhere `CONSENT_VERSION`.
