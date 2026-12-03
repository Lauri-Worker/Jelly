import express from 'express';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { THEMES, SUBJECTS } from './lib/options.js';
import { extractFile } from './lib/extract.js';
import { aiAvailable, generateWithAI } from './lib/ai.js';
import { generateFallback } from './lib/fallback.js';
import PptxGenJS from 'pptxgenjs';
import { buildPptx } from './lib/pptx.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 40 * 1024 * 1024, files: 20 } });
app.use(express.json({ limit: '80mb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/options', (_req, res) => res.json({ themes: THEMES, subjects: SUBJECTS, ai: aiAvailable() }));

app.post('/api/extract', upload.array('files'), async (req, res) => {
  const results = [];
  for (const f of req.files || []) {
    f.originalname = Buffer.from(f.originalname, 'latin1').toString('utf8');
    try {
      results.push(await extractFile(f));
    } catch (e) {
      results.push({ name: f.originalname, error: e.message });
    }
  }
  res.json({ files: results });
});

app.post('/api/generate', async (req, res) => {
  const { materials = [], images = [], settings = {} } = req.body;
  const useAI = settings.mode !== 'offline' && aiAvailable();
  try {
    const deck = useAI ? await generateWithAI({ materials, images, settings }) : generateFallback({ materials, images, settings });
    res.json({ deck, mode: useAI ? 'ki' : 'offline' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || 'Fehler bei der Erstellung.' });
  }
});

app.post('/api/pptx', async (req, res) => {
  try {
    const { deck, settings = {}, images = [], logo = null } = req.body;
    const buf = await buildPptx(deck, settings, images, logo, { PptxGenJS });
    const fname = (deck.title || 'Praesentation').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '_') || 'Praesentation';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="praesentation.pptx"; filename*=UTF-8''${encodeURIComponent(fname)}.pptx`);
    res.send(buf);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Jelly Folien läuft auf http://localhost:${port}  (KI-Modus: ${aiAvailable() ? 'an' : 'aus – Offline-Generator'})`));
