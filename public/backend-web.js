// Browser-Version: KI über das Claude-Konto (als Claude-Artefakt) oder über einen eigenen Gemini-Schlüssel
// (öffentliche Website). Ohne beides: Offline-Generator.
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

// ---------- Gemini (eigener Schlüssel, nur im Browser gespeichert) ----------
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const store = {
  get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ohne Speicher: nur für diese Sitzung */ } },
};
// (alte Schlüsselnamen 'jelly.*' werden übernommen, damit ein gespeicherter Schlüssel erhalten bleibt)
const mem = { key: store.get('presentle.geminiKey') || store.get('jelly.geminiKey'), model: store.get('presentle.geminiModel') || store.get('jelly.geminiModel'), models: null };

async function geminiFetch(path, key, body) {
  let res;
  try {
    res = await fetch(`${GEMINI}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Google ist nicht erreichbar (Internetverbindung prüfen).');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const st = data?.error?.status;
    if (res.status === 400 && /API key/i.test(data?.error?.message || '')) throw new Error('Der Schlüssel ist ungültig.');
    if (res.status === 403) throw new Error('Der Schlüssel hat keinen Zugriff auf die Gemini-API.');
    if (res.status === 429 || st === 'RESOURCE_EXHAUSTED') throw new Error('Gratis-Limit von Gemini erreicht – bitte etwas warten (oder ein anderes Modell wählen).');
    if (res.status === 503) throw new Error('Gemini ist gerade überlastet – bitte gleich nochmal versuchen.');
    throw new Error('Gemini-Fehler: ' + (data?.error?.message || res.status));
  }
  return data;
}

function rankModel(id) {
  const v = parseFloat(id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] || '0');
  const kind = /flash-lite/.test(id) ? 1 : /flash/.test(id) ? 3 : /pro/.test(id) ? 2 : 0;
  const unstable = /preview|exp/.test(id) ? 5 : 0;
  return v * 10 + kind - unstable;
}

async function listGeminiModels(key) {
  const data = await geminiFetch('models?pageSize=200', key);
  return (data.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && /^models\/gemini/.test(m.name)
      && !/embedding|tts|image|live|audio|aqa|robotics|computer|thinking-exp|learnlm|nano/.test(m.name))
    .map((m) => ({ id: m.name, label: `${m.displayName || m.name} (${m.name.replace('models/', '')})` }))
    .sort((a, b) => rankModel(b.id) - rankModel(a.id));
}

export async function saveKey(key, preferred) {
  if (!key) throw new Error('Bitte einen Schlüssel eingeben.');
  const models = await listGeminiModels(key);
  if (!models.length) throw new Error('Mit diesem Schlüssel ist kein passendes Gemini-Modell verfügbar.');
  mem.key = key; mem.models = models;
  mem.model = models.some((m) => m.id === preferred) ? preferred : (models.some((m) => m.id === mem.model) ? mem.model : models[0].id);
  store.set('presentle.geminiKey', key); store.set('presentle.geminiModel', mem.model);
  return models;
}
export function setModel(id) { mem.model = id; store.set('presentle.geminiModel', id); }
export function clearKey() { mem.key = ''; mem.models = null; mem.model = ''; ['presentle', 'jelly'].forEach((n) => { store.set(n + '.geminiKey', ''); store.set(n + '.geminiModel', ''); }); }

async function generateWithGemini(prompt, imgs) {
  const parts = [{ text: prompt }];
  for (const i of imgs) {
    const m = i.dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (m) parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
  }
  const data = await geminiFetch(`${mem.model}:generateContent`, mem.key, {
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.6 },
  });
  const cand = data.candidates?.[0];
  if (!cand) throw new Error('Gemini hat die Anfrage blockiert (' + (data.promptFeedback?.blockReason || 'unbekannt') + ').');
  const text = (cand.content?.parts || []).map((p) => p.text || '').join('');
  if (cand.finishReason === 'MAX_TOKENS') throw new Error('Die Antwort war zu lang – bitte weniger Folien wählen.');
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new Error('Die Gemini-Antwort war kein gültiges Format – bitte erneut versuchen.');
  }
}

// ---------- Status ----------
export async function aiStatus() {
  const s = await samplePromise;
  if (s && !aiBlocked) return { ai: true, keyBox: false, label: '✨ KI-Modus (über dein Claude-Konto)' };
  if (mem.key && !mem.models) { try { await saveKey(mem.key, mem.model); } catch { /* Schlüssel später neu prüfen */ } }
  const gem = Boolean(mem.key && mem.model);
  return { ai: gem, keyBox: true, key: mem.key, model: mem.model, models: mem.models,
    label: gem ? '✨ KI-Modus (Gemini, eigener Schlüssel)' : '⚙️ Offline-Modus (ohne KI)' };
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

function buildPrompt(materials, imgs, settings, maxBytes) {
  let docs = materials.map((m) => `<material name="${m.name}">\n${m.text}\n</material>`).join('\n\n');
  const enc = new TextEncoder();
  let note = '';
  while (enc.encode(docs).length > maxBytes) { docs = docs.slice(0, Math.floor(docs.length * 0.9)); note = '\n(Hinweis: Material wurde wegen der Länge gekürzt.)'; }
  return `${SYSTEM}\n\n${imgs.length ? `Angehängte Bilder in dieser Reihenfolge (imageIndex ab 0): ${imgs.map((i, k) => `${k}: ${i.name}`).join(', ')}\n\n` : ''}MATERIALIEN:\n${docs || '(keine Textmaterialien)'}${note}\n\nEINSTELLUNGEN:\n${settingsText(settings, imgs.map((i) => i.name))}\n\n${FORMAT}`;
}

function finishDeck(deck, imgs, images) {
  if (!deck || !Array.isArray(deck.slides)) throw new Error('Die KI-Antwort war unvollständig – bitte erneut versuchen.');
  deck.title = String(deck.title || 'Präsentation');
  deck.subtitle = deck.subtitle ? String(deck.subtitle) : '';
  deck.slides = deck.slides.filter((s) => s && typeof s === 'object' && s.title);
  deck.slides.forEach((s) => { if (s.layout === 'image') { const img = imgs[s.imageIndex]; s.imageIndex = img ? images.indexOf(img) : -1; } });
  return deck;
}

export async function generate({ materials, images, settings }) {
  const sample = await samplePromise;
  const offline = () => ({ deck: generateFallback({ materials, images, settings }), mode: 'offline' });
  if (settings.mode === 'offline') return offline();
  if (!sample || aiBlocked) {
    if (!mem.key || !mem.model) return offline();
    const imgs = images.filter((i) => /^data:image\/(png|jpeg|gif|webp)/.test(i.dataUrl)).slice(0, 8);
    const deck = await generateWithGemini(buildPrompt(materials, imgs, settings, 600000), imgs);
    return { deck: finishDeck(deck, imgs, images), mode: 'ki' };
  }

  const lim = await sample.limits().catch(() => null);
  const maxImg = lim?.images ? Math.min(lim.images.maxCount, 8) : 0;
  const imgs = images.filter((i) => /^data:image\/(png|jpeg|gif|webp)/.test(i.dataUrl)).slice(0, maxImg);
  const prompt = buildPrompt(materials, imgs, settings, (lim?.maxPromptBytes || 262144) - 12000);
  try {
    const deck = await sample.json(prompt, { modelTier: 'complex', images: imgs.length ? await Promise.all(imgs.map((i) => dataUrlToBlob(i.dataUrl))) : undefined });
    if (!deck || !Array.isArray(deck.slides)) throw { code: 'invalid_json' };
    return { deck: finishDeck(deck, imgs, images), mode: 'ki' };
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
