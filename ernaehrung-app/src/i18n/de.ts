/** Alle sichtbaren Texte. Weitere Sprachen müssen dieselben Schlüssel haben (Typ `Texts`). */
export const de = {
  'app.name': 'Tellerruh',
  'app.disclaimer':
    'Tellerruh ersetzt keine ärztliche Beratung. Sprich bei Erkrankungen, Essstörungen oder Unsicherheit bitte mit einer Fachperson.',

  'common.next': 'Weiter',
  'common.save': 'Speichern',
  'common.back': 'Zurück',
  'common.edit': 'Ändern',
  'common.retry': 'Erneut versuchen',
  'common.loading': 'Deine Angaben werden geladen',
  'common.progress': 'Schritt {current} von {total}',

  'welcome.title': 'Essen im Blick, Kopf frei.',
  'welcome.text':
    'Ein ruhiges Ernährungstagebuch für Erwachsene. Ein paar Fragen, dann passt es zu dir.',
  'welcome.start': 'Los geht’s',
  'welcome.resume': 'Weitermachen',
  'welcome.logo': 'Logo von Tellerruh',

  'consent.title': 'Deine Daten gehören dir',
  'consent.text':
    'Alter, Größe, Gewicht und ob du schwanger bist oder stillst sind Gesundheitsdaten. Wir brauchen dafür deine ausdrückliche Einwilligung.',
  'consent.point1.title': 'Wofür',
  'consent.point1.text': 'Nur, um passende Ziele für dein Tagebuch vorzubereiten.',
  'consent.point2.title': 'Wo',
  'consent.point2.text': 'Nur auf diesem Gerät. Es wird nichts übertragen, und es gibt keine Werbetracker.',
  'consent.point3.title': 'Wie lange',
  'consent.point3.text': 'Bis du sie löschst. Das geht jederzeit, damit endet auch deine Einwilligung.',
  'consent.checkbox':
    'Ich willige ein, dass Tellerruh meine Gesundheitsdaten für diesen Zweck auf diesem Gerät verarbeitet.',
  'consent.missing': 'Setze das Häkchen, wenn du einverstanden bist. Ohne Einwilligung speichern wir nichts.',

  'age.title': 'Wie alt bist du?',
  'age.text': 'Dein Alter fließt in die Berechnung des Grundumsatzes ein.',
  'age.label': 'Alter',
  'age.unit': 'Jahre',
  'age.invalid': 'Bitte gib dein Alter in ganzen Jahren ein, zum Beispiel 34.',

  'sex.title': 'Welche Formel passt zu dir?',
  'sex.text':
    'Die Formel für den Grundumsatz unterscheidet nur zwei Varianten. Wähle, was körperlich am besten zu dir passt.',
  'sex.female': 'Weiblich',
  'sex.male': 'Männlich',
  'sex.average': 'Mittelwert aus beiden',
  'sex.average.hint': 'Wenn keine Variante passt oder du dich nicht festlegen möchtest. Etwas ungenauer.',

  'situation.title': 'Trifft gerade etwas davon zu?',
  'situation.text': 'In der Schwangerschaft und Stillzeit braucht dein Körper mehr. Dann bieten wir keine Gewichtsziele an.',
  'situation.none': 'Nichts davon',
  'situation.pregnant': 'Ich bin schwanger',
  'situation.breastfeeding': 'Ich stille',

  'body.title': 'Wie groß und schwer bist du?',
  'body.text': 'Ungefähre Werte reichen. Du kannst sie später ändern.',
  'body.height': 'Größe',
  'body.weight': 'Gewicht',
  'body.height.invalid': 'Bitte gib eine Größe zwischen {min} und {max} cm ein.',
  'body.weight.invalid': 'Bitte gib ein Gewicht zwischen {min} und {max} kg ein, zum Beispiel 72,5.',

  'activity.title': 'Wie aktiv ist dein Alltag?',
  'activity.text': 'Denk an eine normale Woche, nicht an die beste.',
  'activity.low': 'Überwiegend sitzend',
  'activity.low.hint': 'Büro oder Zuhause, kaum Sport',
  'activity.light': 'Leicht aktiv',
  'activity.light.hint': 'Viele Wege zu Fuß oder 1 bis 3 Mal Sport pro Woche',
  'activity.moderate': 'Aktiv',
  'activity.moderate.hint': 'Viel auf den Beinen oder 3 bis 5 Mal Sport pro Woche',
  'activity.high': 'Sehr aktiv',
  'activity.high.hint': 'Körperliche Arbeit oder fast täglich intensiver Sport',

  'goal.title': 'Was möchtest du erreichen?',
  'goal.text': 'Du kannst dein Ziel jederzeit ändern.',
  'goal.maintain': 'Gewicht halten',
  'goal.maintain.hint': 'Ausgewogen essen und den Überblick behalten',
  'goal.lose': 'Langsam abnehmen',
  'goal.lose.hint': 'In einem Tempo, das zu deinem Alltag passt',
  'goal.gain': 'Zunehmen',
  'goal.gain.hint': 'Schritt für Schritt mehr Energie aufnehmen',
  'goal.block.pregnant':
    'In der Schwangerschaft bieten wir keine Gewichtsziele an. Fragen zum Gewicht klärst du am besten mit deiner Ärztin, deinem Arzt oder deiner Hebamme.',
  'goal.block.breastfeeding':
    'In der Stillzeit bieten wir keine Gewichtsziele an. Deine Hebamme oder deine Praxis berät dich gern.',
  'goal.block.underweight':
    'Abnehmen bieten wir bei deinen Angaben nicht an, weil dein Gewicht für deine Größe schon niedrig ist. Eine ärztliche Praxis kann dich dazu gut beraten.',
  'goal.block.nearUnderweight':
    'Abnehmen bieten wir bei deinen Angaben nicht an, weil dein Gewicht schon am unteren Ende des empfohlenen Bereichs liegt.',
  'goal.target': 'Zielgewicht',
  'goal.target.range': 'Möglich sind {min} bis {max} kg.',
  'goal.target.invalid': 'Bitte gib dein Zielgewicht in Kilogramm ein, zum Beispiel 68,5.',
  'goal.target.notBelowCurrent': 'Dein Zielgewicht sollte höchstens {max} kg betragen.',
  'goal.target.notAboveCurrent': 'Dein Zielgewicht sollte mindestens {min} kg betragen.',
  'goal.target.tooLow': 'Für deine Größe ist {min} kg das niedrigste Ziel, das wir anbieten.',

  'choice.missing': 'Wähle eine Möglichkeit aus, dann geht es weiter.',

  'summary.title': 'Passt alles?',
  'summary.text': 'Schau noch einmal drüber. Alles bleibt änderbar.',
  'summary.age': 'Alter',
  'summary.sex': 'Formel',
  'summary.situation': 'Situation',
  'summary.body': 'Größe und Gewicht',
  'summary.activity': 'Alltag',
  'summary.goal': 'Ziel',
  'summary.age.value': '{age} Jahre',
  'summary.body.value': '{height} cm, {weight} kg',
  'summary.goal.value': '{goal}, bis {target} kg',
  'summary.editLabel': '{field} ändern',
  'summary.finish': 'Profil speichern',

  'home.title': 'Dein Profil steht',
  'home.text': 'Als Nächstes kommen hier dein Tagesziel und dein Tagebuch dazu.',
  'home.review': 'Angaben ansehen und ändern',
  'home.delete': 'Alle Angaben löschen',
  'home.delete.title': 'Alle Angaben löschen?',
  'home.delete.text': 'Dein Profil wird von diesem Gerät entfernt und deine Einwilligung endet. Das lässt sich nicht rückgängig machen.',
  'home.delete.confirm': 'Ja, löschen',
  'home.delete.cancel': 'Behalten',

  'adults.title': 'Tellerruh ist für Erwachsene gemacht',
  'adults.text':
    'Unter 18 braucht dein Körper Energie zum Wachsen. Unsere Formeln passen dafür nicht. Wenn dich Essen oder Gewicht beschäftigt, sprich mit jemandem, dem du vertraust, oder mit deiner Kinder- und Jugendarztpraxis.',
  'adults.deleted': 'Deine Angaben wurden nicht behalten.',
  'adults.back': 'Zum Start',

  'error.load.title': 'Deine Angaben lassen sich gerade nicht öffnen',
  'error.load.text': 'Versuche es noch einmal. Wenn das nicht hilft, kannst du neu beginnen. Dabei werden die gespeicherten Angaben gelöscht.',
  'error.load.reset': 'Neu beginnen',
  'error.save': 'Das Speichern hat nicht geklappt. Deine Eingabe ist noch da.',
  'error.delete': 'Das Löschen hat nicht geklappt. Bitte versuche es noch einmal.',
  'notFound.title': 'Diese Seite gibt es nicht',
} as const;

export type TextKey = keyof typeof de;
export type Texts = Record<TextKey, string>;
