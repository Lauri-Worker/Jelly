// Browser-Version (Claude-Artefakt): KI über das Claude-Konto des Nutzers, Download über die Artefakt-Downloads.
import { THEMES, SUBJECTS, LAYOUTS } from './lib/options.js';
import { SYSTEM, settingsText } from './lib/prompt.js';
import { generateFallback } from './lib/fallback.js';
import { buildPptx } from './lib/pptx.js';
import { extractFiles } from './extract-web.js';

const cap = (name) => (window.claude?.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null));
const samplePromise = cap('sample');
const downloadsPromise = cap('downloads');
let aiBlocked = false;

export async function getOptions() {
  return { themes: THEMES, subjects: SUBJECTS };
}

export async function aiStatus() {
  const s = await samplePromise;
  return s && !aiBlocked ? { ai: true, label: '✨ KI-Modus (über dein Claude-Konto)' } : { ai: false, label: '⚙️ Offline-Modus' };
}

export const extract = extractFiles;

const FORMAT = `Antworte NUR mit einem JSON-Objekt dieser Form (keine weiteren Texte):
{"title": string, "subtitle": string, "slides": [ Folie, ... ]}
Folie = {"layout": eines von ${LAYOUTS.map((l) => `"${l}"`).join(', ')}, "title": string,
  optional je nach Layout: "subtitle": string, "bullets": [string], "left": {"heading": string, "bullets": [string]}, "right": {"heading": string, "bullets": [string]},
  "term": string, "definition": string, "example": string, "quote": string, "author": string,
  "steps": [{"label": string, "text": string}], "questions": [{"question": string, "options": [string], "answer": string}],
  "imageIndex": number, "notes": string}`;

async function dataUrlToBlob(u) {
  return (await fetch(u)).blob();
}

export async function generate({ materials, images, settings }) {
  const sample = await samplePromise;
  if (!sample || aiBlocked || settings.mode === 'offline') return { deck: generateFallback({ materials, images, settings }), mode: 'offline' };

  const lim = await sample.limits().catch(() => null);
  const maxImg = lim?.images ? Math.min(lim.images.maxCount, 8) : 0;
  const imgs = images.filter((i) => /^data:image\/(png|jpeg|gif|webp)/.test(i.dataUrl)).slice(0, maxImg);
  const maxBytes = (lim?.maxPromptBytes || 262144) - 12000;
  let docs = materials.map((m) => `<material name="${m.name}">\n${m.text}\n</material>`).join('\n\n');
  const enc = new TextEncoder();
  let note = '';
  while (enc.encode(docs).length > maxBytes) { docs = docs.slice(0, Math.floor(docs.length * 0.9)); note = '\n(Hinweis: Material wurde wegen der Länge gekürzt.)'; }

  const prompt = `${SYSTEM}\n\n${imgs.length ? `Angehängte Bilder in dieser Reihenfolge (imageIndex ab 0): ${imgs.map((i, k) => `${k}: ${i.name}`).join(', ')}\n\n` : ''}MATERIALIEN:\n${docs || '(keine Textmaterialien)'}${note}\n\nEINSTELLUNGEN:\n${settingsText(settings, imgs.map((i) => i.name))}\n\n${FORMAT}`;
  try {
    const deck = await sample.json(prompt, { modelTier: 'complex', images: imgs.length ? await Promise.all(imgs.map((i) => dataUrlToBlob(i.dataUrl))) : undefined });
    if (!deck || !Array.isArray(deck.slides)) throw { code: 'invalid_json' };
    // Bild-Indizes auf die Gesamtliste der Bilder abbilden
    deck.slides.forEach((s) => { if (s.layout === 'image') { const img = imgs[s.imageIndex]; s.imageIndex = img ? images.indexOf(img) : -1; } });
    return { deck, mode: 'ki' };
  } catch (e) {
    const code = e?.code;
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(code)) {
      aiBlocked = true;
      return { deck: generateFallback({ materials, images, settings }), mode: 'offline' };
    }
    const msg = {
      rate_limited: 'Gerade zu viele Anfragen oder Nutzungslimit erreicht – bitte später erneut versuchen.',
      prompt_too_large: 'Die Materialien sind zu umfangreich – bitte weniger oder kürzere Dateien wählen.',
      invalid_json: 'Die KI-Antwort war unvollständig – bitte erneut versuchen oder weniger Folien wählen.',
      refused: 'Die KI hat die Anfrage abgelehnt. Bitte Materialien prüfen.',
      image_rejected: 'Ein Bild konnte nicht verarbeitet werden – bitte ein anderes Bild verwenden.',
      session_expired: 'Bitte melde dich bei Claude neu an.',
    }[code] || 'Die KI ist gerade nicht erreichbar – bitte erneut versuchen (oder „Ohne KI erstellen“).';
    throw new Error(msg);
  }
}

export async function download({ deck, settings, images, logo, filename }) {
  const blob = await buildPptx(deck, settings, images, logo, { PptxGenJS: window.PptxGenJS, outputType: 'blob' });
  const dl = await downloadsPromise;
  if (!dl) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    return;
  }
  try {
    await dl.save({ filename, data: blob });
  } catch (e) {
    if (e?.code === 'declined') throw new Error('Download abgebrochen.');
    if (e?.code === 'rate_limited') throw new Error('Bitte kurz warten und erneut klicken.');
    if (e?.code === 'host_unavailable') throw new Error('Diese App kann hier keine Dateien speichern – bitte im Browser oder am Computer öffnen.');
    throw new Error('Download nicht möglich: ' + (e?.message || e?.code || e));
  }
}
