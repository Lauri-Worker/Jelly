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

## Umgesetzt in Schritt 2 (`src/domain/energy.ts`)

Vorläufig eingebaut. Die Tests prüfen die Grenzen für 12.960 Kombinationen.

| Regel | Wert | Grundlage |
|---|---|---|
| Formel | Mifflin-St Jeor: 10 × kg + 6,25 × cm − 5 × Jahre, + 5 (männlich) oder − 161 (weiblich) | [PubMed 2305711](https://pubmed.ncbi.nlm.nih.gov/2305711/) |
| Aktivitätsfaktor 1,4 (überwiegend sitzend) und 2,0 (sehr aktiv) | untere Werte der Stufen 1,4 bis 1,5 und 2,0 bis 2,4 | D-A-CH-Werte laut Suchauszug, unter anderem [DGE](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Energie-2015.pdf) |
| Aktivitätsfaktor 1,6 und 1,8 | leicht aktiv, aktiv | [Verbraucherzentrale NRW](https://www.verbraucherzentrale.nrw/wissen/lebensmittel/gesund-ernaehren/ernaehrung-umsatz-kalorien-wie-viel-energie-benoetigt-der-koerper-102519) |
| Größtes Defizit | 500 kcal pro Tag, Vorschlag der App 300 | S3-Leitlinie Adipositas 2024 nennt etwa 500 bis 600 kcal, laut [PTAheute](https://www.ptaheute.de/aktuelles/2024/12/02/adipositas-leitlinie-was-hilft-zur-gewichtsabnahme); [Leitlinie im Original](https://register.awmf.org/assets/guidelines/050-001l_S3_Praevention-Therapie-Adipositas_2024-10.pdf) |
| Schnellstes Tempo | rechnerisch 0,5 kg pro Woche (Folge des größten Defizits) | [NICE](https://nice.org.uk/guidance/cg189/ifp/chapter/How-much-weight-should-you-lose) nennt höchstens 0,5 bis 1 kg |
| Niedrigstes Tagesziel | 1.200 kcal (weiblich), 1.500 kcal (männlich und Mittelwert) | untere Werte der US-Empfehlung, [Tabelle](https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/table/T4) |
| Kein Defizit bei Untergewicht oder knapp darüber | Tagesziel nie unter dem Verbrauch, auch beim Ziel „Halten“ | aus der BMI-Grenze abgeleitet |
| Schwangerschaft und Stillzeit | keine Kalorienzahl | vorsichtige eigene Festlegung |
| Größter Überschuss 500 kcal, Vorschlag 300, Spielraum beim Halten ± 200 | | eigene Festlegung, **ohne Quelle** |
| Umrechnung 7.700 kcal je kg | nur für die Anzeige des Tempos | Faustregel, **Quelle fehlt** |
| Start-Verteilung | 50 % Kohlenhydrate, 30 % Fett, 20 % Eiweiß | **Quelle noch zu bestätigen** |
| Einstellbar | Kohlenhydrate 45 bis 60 %, Fett 20 bis 35 %, Eiweiß 10 bis 35 % | EFSA- und US-Bereiche aus dem Gedächtnis, **nicht bestätigt** |
| Richtwert Eiweiß | 0,8 g je kg, ab 65 Jahren 1,0 g; bei BMI über 25 zählt das Gewicht bei BMI 25 | DGE-Werte aus dem Gedächtnis, **nicht bestätigt**; die BMI-Regel ist eine eigene Näherung |
| Brennwerte | Kohlenhydrate und Eiweiß 4, Fett 9 kcal je g | übliche Werte der EU-Kennzeichnung, **Fundstelle ergänzen** |

NICE beschreibt schon 800 bis 1.200 kcal als Diät für
[spezialisierte Betreuung](https://www.nice.org.uk/guidance/ng246/chapter/physical-activity-and-diet).
Die 1.200 kcal sind deshalb eine Untergrenze und keine Empfehlung.

## Offene Fragen an die fachliche Prüfung

1. Die Formel wurde an Menschen von 19 bis 78 Jahren entwickelt. Wie gehen wir mit 18 und mit über 78 um?
2. Der „Mittelwert aus beiden“ (Konstante −78) ist eine eigene Näherung ohne Studie. Ist das vertretbar?
3. In Schwangerschaft und Stillzeit zeigt die App keine Zahl. Ist das richtig, auch für die Stillzeit?
4. Passen unsere vier Alltagsbeschreibungen zu den Aktivitätsfaktoren 1,4, 1,6, 1,8 und 2,0?
5. Soll die App nach einer Essstörung fragen? Bisher steht dazu nur ein Satz im Hinweis auf der Startseite.
