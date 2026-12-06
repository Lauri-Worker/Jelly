/* Kartenschatz – Kamera & Texterkennung (Tesseract.js, läuft komplett im Browser) */
(function () {
  const CDN = window.KS_CDN || 'https://cdn.jsdelivr.net/npm/';
  const TESS_URL = CDN + 'tesseract.js@5.1.1/dist/tesseract.min.js';
  const TESS_OPTS = {
    workerPath: CDN + 'tesseract.js@5.1.1/dist/worker.min.js',
    corePath: CDN + 'tesseract.js-core@5.1.1',
    langPath: CDN + '@tesseract.js-data/eng/4.0.0_best_int',
  };
  const SPECIES_URL = 'https://pokeapi.co/api/v2/pokemon-species?limit=2000';
  const SPECIES_KEY = 'kartenschatz.species.v1';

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
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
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
    grab(frameEl) {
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
      const scale = Math.min(1, 1400 / sh);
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
  /** Teilt ein Binder-Foto in 3×3 Karten. */
  function cells(src) {
    const out = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const c = document.createElement('canvas');
      c.width = Math.round(src.width / 3); c.height = Math.round(src.height / 3);
      c.getContext('2d').drawImage(src, (src.width / 3) * col, (src.height / 3) * r, src.width / 3, src.height / 3, 0, 0, c.width, c.height);
      out.push(c);
    }
    return out;
  }

  /* ---------------- Namensabgleich ---------------- */
  let species = null; // [{ key: 'mrmime', query: 'mime' }]
  async function loadSpecies() {
    if (species) return species;
    try {
      const cached = JSON.parse(localStorage.getItem(SPECIES_KEY));
      if (Array.isArray(cached) && cached.length > 500) return (species = build(cached));
    } catch {}
    try {
      const r = await fetch(SPECIES_URL);
      const j = await r.json();
      const names = j.results.map((x) => x.name);
      localStorage.setItem(SPECIES_KEY, JSON.stringify(names));
      return (species = build(names));
    } catch (e) {
      console.warn('Pokémon-Namensliste nicht ladbar', e);
      return (species = []);
    }
  }
  function build(names) {
    return names.map((n) => ({
      key: n.replace(/[^a-z]/g, ''),
      query: n.split('-').sort((a, b) => b.length - a.length)[0],
    }));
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
  const STOP = new Set(['basic', 'stage', 'evolves', 'from', 'pokemon', 'trainer', 'item', 'supporter', 'stadium', 'energy',
    'vmax', 'vstar', 'tera', 'ability', 'weakness', 'resistance', 'retreat', 'illus', 'put', 'this', 'card', 'your', 'the', 'and']);
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function matchName(line) {
    const words = fold(line).replace(/[^a-z' .-]/g, ' ').split(/\s+/).map((w) => w.replace(/[^a-z]/g, '')).filter((w) => w.length >= 3 && !STOP.has(w));
    if (!words.length) return null;
    const cands = words.slice();
    for (let i = 0; i < words.length - 1; i++) cands.push(words[i] + words[i + 1]);
    let best = null;
    if (species && species.length) {
      for (const w of cands) {
        const max = w.length <= 4 ? 0 : w.length <= 7 ? 1 : 2;
        for (const s of species) {
          const d = lev(w, s.key, max);
          if (d <= max && (!best || d < best.d || (d === best.d && s.key.length > best.key.length))) best = { ...s, d };
          if (best && best.d === 0 && best.key === w) break;
        }
      }
    }
    if (best) return { name: best.query, exact: true };
    // Fallback (Trainer-/Energiekarten oder ohne Namensliste): längstes Wort
    const w = words.sort((a, b) => b.length - a.length)[0];
    return w.length >= 4 ? { name: w, exact: false } : null;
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
    const btext = await ocr(bottom, '11');
    const num = btext.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').match(/(\d{1,3})\s*\/\s*(\d{2,3})/);
    return {
      blank: false,
      name: m.name,
      exact: m.exact,
      number: num ? String(parseInt(num[1], 10)) : null,
      total: num ? parseInt(num[2], 10) : null,
      ocrLine: line,
    };
  }

  window.Scanner = { Camera, init, readCard, cells, matchName, loadSpecies };
})();
