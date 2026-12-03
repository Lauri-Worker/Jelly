// Gemeinsame Anweisungen für die KI (Server und Browser-Version).
import { SUBJECTS } from './options.js';

export const SYSTEM = `Du bist eine erfahrene Lehrkraft und Präsentationsdesignerin. Du erstellst aus Unterrichtsmaterialien einen didaktisch guten Foliensatz.
Regeln:
- Nutze ausschließlich Inhalte aus den Materialien (plus allgemein anerkanntes Fachwissen, wo es Lücken schließt). Erfinde keine Quellen oder Zahlen.
- Pro Folie höchstens 6 Stichpunkte, jeder höchstens ca. 15 Wörter. Keine ganzen Absätze auf Folien – Details gehören in die Sprechernotizen.
- Wähle passende Layouts abwechslungsreich: bullets, two_column (Vergleich/Pro-Contra), definition (Fachbegriff), quote, steps (Abläufe, Zeitleisten), quiz (Wissensfragen mit Lösung), task (Arbeitsauftrag), image (nur wenn ein passendes Bild in der Bildliste ist), section (Kapitelwechsel), summary, agenda, objectives (Lernziele), sources.
- Die Titelfolie wird automatisch erzeugt: Gib sie NICHT in "slides" aus.
- Fülle nur die Felder, die zum Layout gehören.`;

export function settingsText(s, imageNames) {
  const subj = SUBJECTS[s.subject] || SUBJECTS.allgemein;
  const extras = [];
  if (s.include?.agenda) extras.push('eine Agenda-Folie (agenda) am Anfang');
  if (s.include?.objectives) extras.push('eine Lernziel-Folie (objectives) am Anfang');
  if (s.include?.quiz) extras.push('eine oder zwei Quiz-Folien (quiz) mit 2–4 Fragen inkl. Antwortoptionen und Lösung');
  if (s.include?.task) extras.push('mindestens eine Arbeitsauftrag-Folie (task) mit klaren Operatoren');
  if (s.include?.summary) extras.push('eine Zusammenfassung (summary) am Ende');
  if (s.include?.sources) extras.push('eine Quellen-Folie (sources) am Ende, nur mit Quellen aus dem Material');
  return [
    `Fach: ${subj.name}. Fachspezifische Hinweise: ${subj.hint}`,
    s.grade ? `Klassenstufe / Zielgruppe: ${s.grade}` : '',
    `Sprache der Folien: ${s.language || 'Deutsch'}`,
    `Anzahl Inhaltsfolien (ohne Titelfolie): etwa ${s.slideCount || 10}`,
    `Detailgrad: ${s.detail || 'mittel'}; Tonfall: ${s.tone || 'sachlich'}`,
    s.title ? `Gewünschter Titel: ${s.title}` : 'Wähle einen prägnanten Titel.',
    extras.length ? `Enthalten: ${extras.join('; ')}.` : '',
    s.notes ? 'Schreibe zu jeder Folie hilfreiche Sprechernotizen (2–5 Sätze).' : 'Keine Sprechernotizen.',
    imageNames.length ? `Verfügbare Bilder (imageIndex = Position, ab 0): ${imageNames.map((n, i) => `${i}: ${n}`).join(', ')}` : 'Es sind keine Bilder verfügbar – nutze das Layout image nicht.',
    s.instructions ? `Zusätzliche Wünsche der Lehrkraft: ${s.instructions}` : '',
  ].filter(Boolean).join('\n');
}
