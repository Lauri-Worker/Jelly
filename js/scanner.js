/* Kartenschatz – Kamera & Texterkennung (Tesseract.js, läuft komplett im Browser) */
(function () {
  const CDN = window.KS_CDN || 'https://cdn.jsdelivr.net/npm/';
  const TESS_URL = CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js';
  const TESS_OPTS = {
    workerPath: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
    corePath: CDN + 'tesseract.js-core@5.1.1',
    langPath: CDN + '@tesseract.js-data/eng/4.0.0_best_int',
  };
  const NAMES_URL = 'data/names.json'; // deutsche + englische Pokémon-Namen (liegt bei der App)

  /* ---------------- Kamera ---------------- */
  const Camera = {
    stream: null,
    video: null,
    async start(video) {
      this.video = video;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Dieser Browser erlaubt keinen Kamerazugriff (HTTPS nötig).');
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      });
      video.srcObject = this.stream;
      await video.play().catch(() => {});
      await new Promise((res) => {
        if (video.videoWidth) return res();
        video.addEventListener('loadedmetadata', res, { once: true });
      });
    },
    stop() {
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
      if (this.video) this.video.srcObject = null;
    },
    get track() { return this.stream ? this.stream.getVideoTracks()[0] : null; },
    hasTorch() {
      const t = this.track;
      try { return !!(t && t.getCapabilities && t.getCapabilities().torch); } catch { return false; }
    },
    async torch(on) {
      const t = this.track;
      if (t) await t.applyConstraints({ advanced: [{ torch: on }] });
    },
    /** Schneidet den sichtbaren Rahmen (Element) aus dem Videobild aus. */
    grab(frameEl, maxH = 1400) {
      const v = this.video;
      if (!v || !v.videoWidth) return null;
      const vr = v.getBoundingClientRect();
      const fr = frameEl.getBoundingClientRect();
      const s = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight); // object-fit: cover
      const ox = vr.left + (vr.width - v.videoWidth * s) / 2;
      const oy = vr.top + (vr.height - v.videoHeight * s) / 2;
      let sx = (fr.left - ox) / s, sy = (fr.top - oy) / s, sw = fr.width / s, sh = fr.height / s;
      sx = Math.max(0, sx); sy = Math.max(0, sy);
      sw = Math.min(sw, v.videoWidth - sx); sh = Math.min(sh, v.videoHeight - sy);
      const scale = Math.min(1, maxH / sh);
      const c = document.createElement('canvas');
      c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
      c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
      return c;
    },
  };

  /* ---------------- Bildhilfen ---------------- */
  function crop(src, x, y, w, h, targetW) {
    const sx = src.width * x, sy = src.height * y, sw = src.width * w, sh = src.height * h;
    const scale = targetW / sw;
    const c = document.createElement('canvas');
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  /** Graustufen + Kontrast strecken; liefert Standardabweichung (Detailgrad). */
  function enhance(c) {
    const g = c.getContext('2d', { willReadFrequently: true });
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    let min = 255, max = 0, sum = 0, sum2 = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) {
      const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = y;
      if (y < min) min = y; if (y > max) max = y;
      sum += y; sum2 += y * y;
    }
    const range = Math.max(1, max - min);
    for (let i = 0; i < d.length; i += 4) {
      const y = ((d[i] - min) * 255) / range;
      d[i] = d[i + 1] = d[i + 2] = y;
    }
    g.putImageData(img, 0, 0);
    const mean = sum / n;
    return Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  }
  /* ---------------- Namensabgleich ---------------- */
  let species = null; // [{ key: 'glurak', query: 'Glurak', lang: 'de' }]
  async function loadSpecies() {
    if (species && species.length) return species;
    try {
      const r = await fetch(NAMES_URL);
      const j = await r.json();
      const en = new Set(j.en);
      const out = [];
      const seen = new Set();
      // deutsche Namen zuerst (gleich geschriebene wie „Pikachu" zählen als deutsch)
      j.de.forEach((n) => add(out, seen, n, 'de'));
      j.en.forEach((n) => add(out, seen, n, 'en'));
      species = out;
    } catch (e) {
      console.warn('Pokémon-Namensliste nicht ladbar', e);
      species = [];
    }
    return species;
  }
  function add(out, seen, name, lang) {
    const key = fold(name).replace(/[^a-z]/g, '');
    if (key.length < 3 || seen.has(key)) return;
    seen.add(key);
    out.push({ key, query: name.replace(/[♀♂]/g, '').trim(), lang });
  }
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < best) best = cur[j];
      }
      if (best > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  const STOP = new Set(['basis', 'phase', 'entwickelt', 'sich', 'aus', 'unterstutzer', 'stadion', 'energie', 'schwache',
    'resistenz', 'ruckzug', 'fahigkeit', 'illustration', 'basic', 'stage', 'evolves', 'from', 'pokemon', 'trainer', 'item', 'supporter', 'stadium', 'energy',
    'vmax', 'vstar', 'tera', 'ability', 'weakness', 'resistance', 'retreat', 'illus', 'put', 'this', 'card', 'your', 'the', 'and']);
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function wordsOf(line) {
    return fold(line).replace(/[^a-z' .-]/g, ' ').split(/\s+/).map((w) => w.replace(/[^a-z]/g, '')).filter((w) => w.length >= 3 && !STOP.has(w));
  }
  function bestSpecies(words) {
    const cands = words.slice();
    for (let i = 0; i < words.length - 1; i++) cands.push(words[i] + words[i + 1]);
    let best = null;
    for (const w of cands) {
      const max = w.length <= 4 ? 0 : w.length <= 7 ? 1 : 2;
      for (const s of species) {
        const d = lev(w, s.key, max);
        if (d <= max && (!best || d < best.d || (d === best.d && s.key.length > best.key.length))) best = { ...s, d };
      }
    }
    return best;
  }
  /** Sucht in (mehrzeiligem) OCR-Text den besten Pokémon-Namen. */
  function matchName(text) {
    const lines = String(text || '').split(/\n+/).filter((l) => l.trim());
    let best = null, bestLine = '';
    if (species && species.length) {
      for (const line of lines) {
        const b = bestSpecies(wordsOf(line));
        if (b && (!best || b.d < best.d || (b.d === best.d && b.key.length > best.key.length))) { best = b; bestLine = line; }
      }
    }
    if (best) return { name: best.query, lang: best.lang, exact: true, line: bestLine.trim() };
    // Fallback (Trainer-/Energiekarten oder ohne Namensliste): längstes Wort der ersten Zeile
    const words = wordsOf(lines[0] || '');
    const w = words.sort((a, b) => b.length - a.length)[0];
    return w && w.length >= 4 ? { name: w, exact: false, line: (lines[0] || '').trim() } : null;
  }

  /* ---------------- OCR ---------------- */
  let worker = null, loading = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Texterkennung konnte nicht geladen werden'));
      document.head.appendChild(s);
    });
  }
  async function init(onProgress) {
    if (worker) return worker;
    if (!loading) {
      loading = (async () => {
        if (!window.Tesseract) await loadScript(TESS_URL);
        const [w] = await Promise.all([
          window.Tesseract.createWorker('eng', 1, {
            ...TESS_OPTS,
            logger: (m) => onProgress && m.status && onProgress(m),
          }),
          loadSpecies(),
        ]);
        worker = w;
        return w;
      })();
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  async function ocrData(canvas, psm) {
    await worker.setParameters({ tessedit_pageseg_mode: psm, user_defined_dpi: '300' });
    const { data } = await worker.recognize(canvas);
    return data;
  }
  function linesOf(data) {
    if (Array.isArray(data.lines) && data.lines.length) return data.lines;
    const out = [];
    (data.blocks || []).forEach((b) => (b.paragraphs || []).forEach((p) => (p.lines || []).forEach((l) => out.push(l))));
    return out;
  }

  async function ocr(canvas, psm) {
    await worker.setParameters({ tessedit_pageseg_mode: psm, user_defined_dpi: '300' });
    const { data } = await worker.recognize(canvas);
    return (data.text || '').trim();
  }

  /**
   * Liest Name und Sammlernummer einer Karte (Canvas im Format 63:88).
   * Rückgabe: null (leer / nichts erkannt) oder { name, exact, number, total, ocrLine }
   */
  async function readCard(card) {
    const nameStrip = crop(card, 0.03, 0.025, 0.72, 0.095, 900);
    const detail = enhance(nameStrip);
    if (detail < 14) return { blank: true };
    const line = await ocr(nameStrip, '7');
    const m = matchName(line);
    if (!m) return { blank: false, ocrLine: line };
    const bottom = crop(card, 0, 0.87, 1, 0.12, 1000);
    enhance(bottom);
    const n = parseNumber(await ocr(bottom, '11'));
    return { blank: false, name: m.name, lang: m.lang || 'de', exact: m.exact, number: n.number, total: n.total, ocrLine: line };
  }

  function parseNumber(text) {
    const num = text.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').match(/(\d{1,3})\s*\/\s*(\d{2,3})/);
    return num ? { number: String(parseInt(num[1], 10)), total: parseInt(num[2], 10) } : { number: null, total: null };
  }

  /**
   * Liest eine ganze Binderseite. Statt die Seite starr in 3×3 Felder zu schneiden,
   * wird der gesamte Text gelesen und jeder gefundene Pokémon-Name als eine Karte
   * gezählt – so ist egal, wie schief oder groß die Seite im Rahmen sitzt.
   * Rückgabe: Liste von { name, exact, number, total, ocrLine } (Lesereihenfolge).
   */
  async function readPage(page, onStep) {
    const scale = Math.min(2.2, Math.max(1, 2200 / page.width));
    const big = document.createElement('canvas');
    big.width = Math.round(page.width * scale); big.height = Math.round(page.height * scale);
    const g = big.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(page, 0, 0, big.width, big.height);
    enhance(big);
    const data = await ocrData(big, '11');

    // Kandidaten: Zeilen, die einen Pokémon-Namen enthalten
    let cands = [];
    for (const l of linesOf(data)) {
      const m = species && species.length ? bestSpecies(wordsOf(l.text || '')) : null;
      if (!m) continue;
      const b = l.bbox;
      cands.push({ name: m.query, lang: m.lang, d: m.d, line: (l.text || '').trim(), x: b.x0, y: b.y0, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, h: b.y1 - b.y0 });
    }
    if (!cands.length) return [];
    // Kartennamen sind groß gedruckt – kleine Treffer (z. B. „Entwickelt sich aus …", Attackentext) verwerfen
    const maxH = Math.max(...cands.map((c) => c.h));
    cands = cands.filter((c) => c.h >= maxH * 0.55);
    // Treffer, die zu nah beieinander liegen, gehören zur selben Karte
    const cardW = big.width / 3.4, cardH = big.height / 3.4;
    cands.sort((a, b) => b.h - a.h || a.d - b.d);
    const picked = [];
    for (const c of cands) {
      if (picked.some((p) => Math.abs(p.cx - c.cx) < cardW * 0.6 && Math.abs(p.cy - c.cy) < cardH * 0.6)) continue;
      picked.push(c);
    }
    // Lesereihenfolge: Reihe für Reihe
    const rowH = big.height / 3;
    picked.sort((a, b) => Math.floor(a.cy / rowH) - Math.floor(b.cy / rowH) || a.cx - b.cx);

    // Sammlernummer unten links/rechts auf der Karte versuchen (klappt nur bei scharfen Fotos)
    const out = [];
    for (let i = 0; i < picked.length; i++) {
      const c = picked[i];
      if (onStep) onStep(i + 1, picked.length);
      let n = { number: null, total: null };
      try {
        const x0 = Math.max(0, c.x - cardW * 0.12), y0 = Math.min(big.height - 1, c.y + cardH * 0.80);
        const w = Math.min(big.width - x0, cardW * 1.15), h = Math.min(big.height - y0, cardH * 0.25);
        if (w > 20 && h > 10) {
          const strip = crop(big, x0 / big.width, y0 / big.height, w / big.width, h / big.height, 1400);
          enhance(strip);
          n = parseNumber(await ocr(strip, '11'));
        }
      } catch {}
      out.push({ blank: false, name: c.name, lang: c.lang, exact: true, number: n.number, total: n.total, ocrLine: c.line });
    }
    return out;
  }

  window.Scanner = { Camera, init, readCard, readPage, matchName, loadSpecies };
})();
