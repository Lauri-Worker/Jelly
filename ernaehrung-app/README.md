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
- `src/state`: Profil laden, speichern, löschen
- `src/i18n`: alle Texte; eine neue Sprache braucht dieselben Schlüssel wie `de.ts`
- `src/ui`: Farben, Bausteine, Logo, Illustration
- `src/app`: Screens (Expo Router)
- `scripts/offline.mjs`: Service Worker für den Web-Build
- `docs/grenzwerte.md`: Grenzwerte mit Quellen, **zur Prüfung**

## Stand

- [x] 1. Onboarding
- [x] 2. Tagesziel mit Kalorien und Nährstoffen
- [x] 3. Tagebuch, offline nutzbar (Abgleich folgt mit dem Konto)
- [ ] 4. Lebensmittel, Barcode (Open Food Facts)
- [ ] 5. Wasser
- [ ] 6. Gewicht
- [ ] 7. Rezepte
- [ ] Konto und Synchronisierung (Supabase mit Row Level Security), Datenexport

## Datenschutz

Profil und Tagebuch liegen nur auf dem Gerät, ohne zusätzliche Verschlüsselung durch die App. Android-Backups
sind abgeschaltet. Vor der Einwilligung wird nichts gespeichert. Sobald Daten an Supabase gehen,
braucht es einen neuen Einwilligungstext und eine höhere `CONSENT_VERSION`.
