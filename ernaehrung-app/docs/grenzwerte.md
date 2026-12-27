# Grenzwerte zur Prüfung

Stand: 27.12.2026. **Status: Vorschlag, noch nicht fachlich freigegeben.**

Die Originalseiten waren aus der Entwicklungsumgebung nicht abrufbar. Die Aussagen stammen aus
Suchauszügen dieser Quellen. Vor einer Veröffentlichung müssen sie im Original nachgelesen und von
einer Fachperson (Ernährungsmedizin oder Diätassistenz) freigegeben werden.

## Schon umgesetzt (Schritt 1, `src/domain/limits.ts`)

| Regel | Wert | Grundlage |
|---|---|---|
| Mindestalter | 18 Jahre | Produktvorgabe |
| Kein Abnehmziel bei Untergewicht | BMI unter 18,5 | [gesund.bund.de](https://gesund.bund.de/untergewicht) |
| Niedrigstes Zielgewicht | BMI 18,5, auf 0,1 kg aufgerundet | aus derselben Grenze abgeleitet |
| Schwangerschaft: kein Gewichtsziel | gesperrt | Produktvorgabe, gestützt durch [Gesundheits-Lexikon](https://www.gesundheits-lexikon.com/Schwangerschaft-Stillphase/Ernaehrung-fuer-Schwangere/Abnehmen-in-der-Schwangerschaft-Warum-Gewichtsreduktion-riskant-ist) (Sekundärquelle) |
| Stillzeit: kein Gewichtsziel | gesperrt | Produktvorgabe, gestützt durch [Gesund ins Leben](https://www.gesund-ins-leben.de/fileadmin/resources/files/PDFs/0180_2250_web_botschaften.pdf): nicht auf Diät setzen |
| Eingabegrenzen | 120 bis 230 cm, 30 bis 350 kg, bis 110 Jahre | eigene Festlegung gegen Tippfehler, keine medizinische Aussage |

In Schwangerschaft und Stillzeit ist auch „Zunehmen“ gesperrt. Das geht über die Vorgabe hinaus.

## Vorschlag für Schritt 2 (noch nicht umgesetzt)

| Regel | Vorschlag | Grundlage |
|---|---|---|
| Größtes Defizit | 500 kcal pro Tag | S3-Leitlinie Adipositas 2024 nennt etwa 500 bis 600 kcal, laut [PTAheute](https://www.ptaheute.de/aktuelles/2024/12/02/adipositas-leitlinie-was-hilft-zur-gewichtsabnahme); [Leitlinie im Original](https://register.awmf.org/assets/guidelines/050-001l_S3_Praevention-Therapie-Adipositas_2024-10.pdf) |
| Schnellstes Tempo | 0,5 kg pro Woche | [NICE](https://nice.org.uk/guidance/cg189/ifp/chapter/How-much-weight-should-you-lose) nennt höchstens 0,5 bis 1 kg; wir nehmen das untere Ende |
| Niedrigstes Tagesziel | 1.200 kcal (weiblich), 1.500 kcal (männlich und Mittelwert) | untere Werte der US-Empfehlung 1.200 bis 1.500 und 1.500 bis 1.800 kcal, [Tabelle](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/table/T4) |
| Unter 800 kcal | nie möglich | laut [NICE NG246](https://www.nice.org.uk/guidance/ng246/chapter/physical-activity-and-diet) nur in fachlicher Betreuung |
| Formel | Mifflin-St Jeor: 10 × kg + 6,25 × cm − 5 × Jahre, + 5 (männlich) oder − 161 (weiblich) | [PubMed 2305711](https://pubmed.ncbi.nlm.nih.gov/2305711/) |

NICE beschreibt schon 800 bis 1.200 kcal als Diät für spezialisierte Betreuung. Die 1.200 kcal sind
deshalb eine Untergrenze und keine Empfehlung.

## Offene Fragen an die fachliche Prüfung

1. Die Formel wurde an Menschen von 19 bis 78 Jahren entwickelt. Wie gehen wir mit 18 und mit über 78 um?
2. Der „Mittelwert aus beiden“ (Konstante −78) ist eine eigene Näherung ohne Studie. Ist das vertretbar?
3. Zeigen wir in Schwangerschaft und Stillzeit gar kein Kalorienziel? Vorschlag: ja, nur Tagebuch.
4. Für die Aktivitätsfaktoren fehlt noch eine geprüfte Quelle.
5. Soll die App nach einer Essstörung fragen? Bisher steht dazu nur ein Satz im Hinweis auf der Startseite.
