# Tellerruh (Arbeitstitel)

Ruhiges Ernährungstagebuch für Erwachsene. iOS, Android und Web aus einer Codebasis mit Expo und
TypeScript. Das Projekt ist eigenständig: eigenes Design, eigene Texte, keine gemeinsamen Dateien
mit anderen Projekten.

## Starten

```bash
npm install
npm run web        # im Browser
npm start          # QR-Code für das Handy
npm test && npm run typecheck && npm run lint
```

## Aufbau

- `src/domain`: Fachlogik und Grenzwerte, ohne Oberfläche, mit Tests
- `src/state`: Profil laden, speichern, löschen
- `src/i18n`: alle Texte; eine neue Sprache braucht dieselben Schlüssel wie `de.ts`
- `src/ui`: Farben, Bausteine, Logo, Illustration
- `src/app`: Screens (Expo Router)
- `docs/grenzwerte.md`: Grenzwerte mit Quellen, **zur Prüfung**

## Stand

- [x] 1. Onboarding
- [ ] 2. Tagesziel
- [ ] 3. Tagebuch (offline)
- [ ] 4. Lebensmittel, Barcode (Open Food Facts)
- [ ] 5. Wasser
- [ ] 6. Gewicht
- [ ] 7. Rezepte
- [ ] Konto und Synchronisierung (Supabase mit Row Level Security), Datenexport

## Datenschutz

Das Profil liegt nur auf dem Gerät, ohne zusätzliche Verschlüsselung durch die App. Android-Backups
sind abgeschaltet. Vor der Einwilligung wird nichts gespeichert. Sobald Daten an Supabase gehen,
braucht es einen neuen Einwilligungstext und eine höhere `CONSENT_VERSION`.
