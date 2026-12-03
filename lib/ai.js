// KI-Modus: Claude strukturiert die Materialien zu einem Foliensatz (JSON nach festem Schema).
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { LAYOUTS } from './options.js';
import { SYSTEM, settingsText } from './prompt.js';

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
