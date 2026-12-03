// KI-Modus: Claude strukturiert die Materialien zu einem Foliensatz (JSON nach festem Schema).
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { SUBJECTS, LAYOUTS } from './options.js';

const Item = z.object({ label: z.string(), text: z.string() });
const Slide = z.object({
  layout: z.enum(LAYOUTS),
  title: z.string(),
  subtitle: z.string().optional(),
  bullets: z.array(z.string()).optional().describe('Stichpunkte (bullets, objectives, summary, agenda, sources, task, image)'),
  left: z.object({ heading: z.string(), bullets: z.array(z.string()) }).optional().describe('two_column: linke Spalte'),
  right: z.object({ heading: z.string(), bullets: z.array(z.string()) }).optional().describe('two_column: rechte Spalte'),
  term: z.string().optional().describe('definition: Begriff'),
  definition: z.string().optional().describe('definition: Erklärung'),
  example: z.string().optional().describe('definition: Beispiel'),
  quote: z.string().optional(),
  author: z.string().optional(),
  steps: z.array(Item).optional().describe('steps: Ablauf/Zeitleiste, label = Schritt/Jahr'),
  questions: z.array(z.object({ question: z.string(), options: z.array(z.string()), answer: z.string() })).optional().describe('quiz'),
  imageIndex: z.number().int().optional().describe('image: Index des Bildes aus der Bildliste'),
  notes: z.string().optional().describe('Sprechernotizen'),
});
const Deck = z.object({ title: z.string(), subtitle: z.string(), slides: z.array(Slide) });

const SYSTEM = `Du bist eine erfahrene Lehrkraft und Präsentationsdesignerin. Du erstellst aus Unterrichtsmaterialien einen didaktisch guten Foliensatz.
Regeln:
- Nutze ausschließlich Inhalte aus den Materialien (plus allgemein anerkanntes Fachwissen, wo es Lücken schließt). Erfinde keine Quellen oder Zahlen.
- Pro Folie höchstens 6 Stichpunkte, jeder höchstens ca. 15 Wörter. Keine ganzen Absätze auf Folien – Details gehören in die Sprechernotizen.
- Wähle passende Layouts abwechslungsreich: bullets, two_column (Vergleich/Pro-Contra), definition (Fachbegriff), quote, steps (Abläufe, Zeitleisten), quiz (Wissensfragen mit Lösung), task (Arbeitsauftrag), image (nur wenn ein passendes Bild in der Bildliste ist), section (Kapitelwechsel), summary, agenda, objectives (Lernziele), sources.
- Die Titelfolie wird automatisch erzeugt: Gib sie NICHT in "slides" aus.
- Fülle nur die Felder, die zum Layout gehören.`;

function settingsText(s, imageNames) {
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

export function aiAvailable() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export async function generateWithAI({ materials, images, settings }) {
  const client = new Anthropic();
  const docs = materials.map((m) => `<material name="${m.name}">\n${m.text}\n</material>`).join('\n\n');
  const content = [];
  // Bis zu 8 Bilder mitschicken, damit Claude sie passend zuordnen kann.
  images.slice(0, 8).forEach((img, i) => {
    const m = img.dataUrl.match(/^data:(image\/(?:png|jpeg|gif|webp));base64,(.+)$/);
    if (m) content.push({ type: 'text', text: `Bild ${i}: ${img.name}` }, { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
  });
  content.push({ type: 'text', text: `MATERIALIEN:\n${docs || '(keine Textmaterialien)'}\n\nEINSTELLUNGEN:\n${settingsText(settings, images.map((i) => i.name))}\n\nErstelle jetzt den Foliensatz.` });

  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Deck) },
    system: SYSTEM,
    messages: [{ role: 'user', content }],
  }, { timeout: 10 * 60 * 1000 });

  if (response.stop_reason === 'refusal') throw new Error('Die KI hat die Anfrage abgelehnt. Bitte Materialien prüfen.');
  if (response.stop_reason === 'max_tokens') throw new Error('Die Antwort war zu lang. Bitte weniger Folien oder weniger Material wählen.');
  if (!response.parsed_output) throw new Error('Die KI-Antwort konnte nicht gelesen werden. Bitte erneut versuchen.');
  return response.parsed_output;
}
