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

  /** Wort leitet den Hinweis „Entsteht aus X" / „Entwickelt sich aus X" / „Evolves from X" ein? */
  function isEvoMarker(w) {
    return w === 'aus' || w === 'from' || lev(w, 'entsteht', 2) <= 2 || lev(w, 'entwickelt', 2) <= 2 || lev(w, 'evolves', 2) <= 2;
  }
  /**
   * Wörter einer OCR-Zeile, ohne Füllwörter – und ohne den Namen der Vorentwicklung, der auf
   * Phase-1/2-Karten klein unter dem Namen steht (sonst würde z. B. Cosmovum als Cosmog erkannt).
   */
  function wordsOf(line) {
    const raw = fold(line).replace(/[^a-z' .-]/g, ' ').split(/\s+/).map((w) => w.replace(/[^a-z]/g, '')).filter(Boolean);
    const out = [];
    let skip = 0;
    for (const w of raw) {
      if (w.length >= 3 && isEvoMarker(w)) { skip = 2; continue; }
      if (skip > 0 && w.length >= 3) { skip--; continue; }
      if (w.length >= 3 && !STOP.has(w)) out.push(w);
    }
    return out;
  }
  function bestSpecies(words, strict = false) {
    const cands = words.slice();
    for (let i = 0; i < words.length - 1; i++) cands.push(words[i] + words[i + 1]);
    let best = null;
    for (const w of cands) {
      // strict: für verrauschten Text ganzer Seiten – weniger Toleranz, sonst entstehen Zufallstreffer
      const max = strict ? (w.length <= 6 ? 0 : 1) : w.length <= 4 ? 0 : w.length <= 7 ? 1 : 2;
      for (const s of species) {
        const d = lev(w, s.key, max);
        if (d <= max && (!best || d < best.d || (d === best.d && s.key.length > best.key.length))) best = { ...s, d };
      }
      // abgeschnitten gelesen („Aggros" → Aggrostella statt Aggron): eindeutiger Namensanfang zählt fast wie exakt
      if (w.length >= (strict ? 6 : 5) && (!best || best.d >= 1)) {
        const pre = species.filter((s) => s.key.length > w.length && s.key.startsWith(w));
        const keys = new Set(pre.map((s) => s.key));
        if (keys.size === 1 && (!best || best.d > 0.5)) best = { ...pre[0], d: 0.5 };
      }
    }
    return best;
  }
  /** Ähnliche Namen (Lesefehler, abgeschnittene Wörter) – Kandidaten für den Bildabgleich. */
  function nearSpecies(words, n = 4) {
    const out = [];
    for (const w of words) {
      if (w.length < 4) continue;
      for (const s of species) {
        let d = lev(w, s.key, 2);
        if (d > 2 && w.length >= 4 && s.key.startsWith(w)) d = 1;
        if (d <= 2 && !(w.length <= 4 && d > 0 && !s.key.startsWith(w))) out.push({ name: s.query, lang: s.lang, d });
      }
    }
    out.sort((a, b) => a.d - b.d);
    const res = [];
    for (const o of out) if (!res.some((r) => r.name === o.name)) res.push({ name: o.name, lang: o.lang });
    return res.slice(0, n);
  }
  /** Sucht in (mehrzeiligem) OCR-Text den besten Pokémon-Namen. */
  function matchName(text) {
    const lines = String(text || '').split(/\n+/).filter((l) => l.trim());
    const hits = [];
    if (species && species.length) {
      lines.forEach((line, i) => {
        const b = bestSpecies(wordsOf(line));
        if (b) hits.push({ ...b, line: line.trim(), i });
      });
    }
    // bester Treffer: wenigste Lesefehler, dann weiter oben (der Name steht ganz oben), dann längerer Name
    hits.sort((a, b) => a.d - b.d || a.i - b.i || b.key.length - a.key.length);
    if (hits.length) {
      const best = hits[0];
      const alts = [];
      const add = (a) => { if (a.name !== best.query && !alts.some((x) => x.name === a.name)) alts.push(a); };
      hits.slice(1).forEach((h) => add({ name: h.query, lang: h.lang }));
      nearSpecies(wordsOf(best.line)).forEach(add);
      return { name: best.query, lang: best.lang, exact: true, line: best.line, alts };
    }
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
  async function readCard(card, withNumber = true) {
    // ganze Breite: links der Name, rechts die KP (hilft, die richtige Version zu finden)
    const nameStrip = crop(card, 0.03, 0.025, 0.94, 0.095, 1200);
    const detail = enhance(nameStrip);
    if (detail < 14) return { blank: true };
    let line = await ocr(nameStrip, '7');
    let m = matchName(line);
    let hp = parseHp(line);
    if (!m || !hp) {
      // zweiter Versuch: oberen Kartenbereich als verstreuten Text lesen
      const top = crop(card, 0, 0, 1, 0.16, 1400);
      enhance(top);
      const t = await ocr(top, '11');
      if (!m || !m.exact) {
        // aus verrauschtem Text nur echte Pokémon-Namen übernehmen, keine geratenen Wörter
        const m2 = matchName(t);
        if (m2 && m2.exact) { m = m2; line = m2.line || line; }
      }
      if (!hp) hp = parseHp(t);
    }
    if (!m) return { blank: false, ocrLine: line };
    const n = withNumber ? await readNumber(card) : { number: null, total: null };
    return { blank: false, name: m.name, lang: m.lang || 'de', exact: m.exact, alts: m.alts || [], hp, number: n.number, total: n.total, promo: !!n.promo, ocrLine: line };
  }

  /**
   * Sammlernummer („58/156"): winzig gedruckt, neuere Karten unten links, ältere unten rechts.
   * Mehrere Ausschnitte nacheinander probieren, bis einer eine Nummer liefert.
   */
  async function readNumber(card, maxTries = 99) {
    const tries = [
      [0, 0.9, 0.45, 0.08, 1600, '6'],
      [0, 0.885, 0.5, 0.1, 1600, '6'],
      [0.55, 0.9, 0.45, 0.08, 1600, '6'],
      [0.5, 0.885, 0.5, 0.1, 1600, '6'],
      [0, 0.885, 0.5, 0.1, 1600, '6', true],
      [0, 0.84, 1, 0.16, 1800, '11'],
    ];
    for (const [x, y, w, h, W, psm, bin] of tries.slice(0, maxTries)) {
      const k = crop(card, x, y, w, h, W);
      enhance(k);
      if (bin) binarize(k);
      const n = parseNumber(await ocr(k, psm));
      if (n.number) return n;
    }
    return { number: null, total: null };
  }

  function binarize(c) {
    const g = c.getContext('2d', { willReadFrequently: true });
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i];
    const t = sum / (d.length / 4);
    for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i] > t ? 255 : 0;
    g.putImageData(img, 0, 0);
  }

  const DIGIT = { O: '0', o: '0', D: '0', Q: '0', I: '1', l: '1', '|': '1', '!': '1', i: '1', S: '5', s: '5', B: '8', Z: '2', z: '2', G: '6', E: '6', b: '6', T: '7' };
  function parseNumber(text) {
    const m = String(text).match(/([0-9ODQIl|!iSsBZzGEbT]{1,3})\s*[\/7]\s*([0-9ODQIl|!iSsBZzGEbT]{2,3})(?![0-9])/g);
    if (m) {
      for (const tok of m) {
        const t = tok.match(/([0-9ODQIl|!iSsBZzGEbT]{1,3})\s*[\/7]\s*([0-9ODQIl|!iSsBZzGEbT]{2,3})/);
        const a = t[1].replace(/./g, (ch) => DIGIT[ch] || ch), b = t[2].replace(/./g, (ch) => DIGIT[ch] || ch);
        if (!/^\d+$/.test(a) || !/^\d+$/.test(b)) continue;
        const na = parseInt(a, 10), nb = parseInt(b, 10);
        if (nb < 10 || na < 1) continue;
        // echte Ziffern bevorzugen: ein „/" muss es sein, außer beide Teile sind eindeutig Ziffern
        if (!tok.includes('/') && !/\d{1,3}\s*7\s*\d{2,3}/.test(tok)) continue;
        return { number: String(na), total: nb };
      }
    }
    // Promokarten: „HGSS21", „SM42", „SWSH050", „XY12", „BW34", „DP07", „SVP 045"
    const pm = String(text).toUpperCase().match(/\b(HGSS|SWSH|SVP|SM|XY|BW|DP)\s?[-.]?\s?([0-9OIL]{1,3})\b/);
    if (pm) {
      const d = pm[2].replace(/O/g, '0').replace(/[IL]/g, '1');
      if (/^\d+$/.test(d) && parseInt(d, 10) > 0) return { number: pm[1] === 'SVP' ? String(parseInt(d, 10)) : pm[1] + d, total: null, promo: true };
    }
    return { number: null, total: null };
  }

  /** KP/HP aus der Namenszeile („Giratina KP 160"). */
  function parseHp(text) {
    const t = String(text).replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0');
    let m = t.match(/(?:K\s?P|H\s?P)\s*[:.]?\s*(\d{2,3})/i) || t.match(/(\d{2,3})\s*(?:K\s?P|H\s?P)\b/i);
    let v = m ? parseInt(m[1], 10) : null;
    if (!v) {
      // freistehende Zahl; „1600" = „160" + KP-Symbol, das als 0 gelesen wurde
      const all = (t.match(/(?<!\d)\d{2,4}(?!\d)/g) || []).map((x) => (x.length === 4 ? Number(x.slice(0, 3)) : Number(x)))
        .filter((x) => x >= 30 && x <= 400 && x % 10 === 0);
      v = all.length ? all[all.length - 1] : null;
    }
    return v && v >= 30 && v <= 400 ? v : null;
  }

  /** 3×3-Zellen einer Binderseite, mit etwas Rand (Karten sitzen nie exakt im Raster). */
  function cells(src, pad = 0.06) {
    const out = [];
    const cw = src.width / 3, ch = src.height / 3;
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const x0 = Math.max(0, cw * (col - pad)), y0 = Math.max(0, ch * (r - pad));
      const x1 = Math.min(src.width, cw * (col + 1 + pad)), y1 = Math.min(src.height, ch * (r + 1 + pad));
      const c = document.createElement('canvas');
      c.width = Math.round(x1 - x0); c.height = Math.round(y1 - y0);
      c.getContext('2d').drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
      out.push(c);
    }
    return out;
  }

  /** Eine Karte in einer Binder-Zelle: oberes Drittel als verstreuten Text lesen (Lage egal). */
  async function readCell(cell) {
    // a) wie beim Einzelscan: Zelle ohne Rand als Karte behandeln
    const inner = document.createElement('canvas');
    const px = cell.width * 0.05, py = cell.height * 0.05;
    inner.width = Math.round(cell.width - 2 * px); inner.height = Math.round(cell.height - 2 * py);
    inner.getContext('2d').drawImage(cell, px, py, inner.width, inner.height, 0, 0, inner.width, inner.height);
    const r = await readCard(inner, false);
    if (r && r.name && r.exact) return { name: r.name, lang: r.lang, hp: r.hp, line: r.ocrLine, alts: r.alts || [] };
    // b) Karte sitzt verschoben: obere Hälfte der Zelle als verstreuten Text lesen, in zwei Größen
    //    (Tesseract reagiert empfindlich auf den Ausschnitt – zwei Varianten fangen das meist ab)
    for (const [W, psm] of [[1000, '11'], [1600, '11'], [1600, '12']]) {
      const k = crop(cell, 0, 0, 1, 0.55, W);
      if (enhance(k) < 14) return null;
      const t = await ocr(k, psm);
      const m = matchName(t);
      if (m && m.exact) return { name: m.name, lang: m.lang, hp: parseHp(m.line) || parseHp(t), line: m.line || t, alts: m.alts || [] };
    }
    return null;
  }

  /**
   * Liest eine Binderseite (3×3). Zuerst wird die ganze Seite auf einmal gelesen (schnell,
   * klappt bei klaren Fotos); jede Zelle ohne Treffer wird danach einzeln genauer gelesen.
   * Rückgabe: Liste von { name, lang, hp, number, total, ocrLine } in Lesereihenfolge.
   */
  /**
   * Findet den Bereich der Karten im Foto (Binder mit Rand, Tisch, Hand …) über die gelben
   * Kartenränder. Rückgabe {x, y, w, h} in Pixeln oder null, wenn nichts Eindeutiges gefunden wird.
   */
  function findGrid(src) {
    const W = 240, H = Math.max(1, Math.round(src.height * W / src.width));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    const col = new Float32Array(W), row = new Float32Array(H);
    let total = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2];
      if (r > 130 && gg > 100 && r - b > 70 && gg - b > 50 && Math.abs(r - gg) < 90) { col[x]++; row[y]++; total++; }
    }
    if (total < W * H * 0.02) return null;
    const bounds = (a, n) => {
      const sm = Array.from(a, (_, i) => (a[Math.max(0, i - 1)] + a[i] + a[Math.min(n - 1, i + 1)]) / 3);
      const mx = Math.max(...sm), th = mx * 0.18;
      let lo = 0, hi = n - 1;
      while (lo < n && sm[lo] < th) lo++;
      while (hi > lo && sm[hi] < th) hi--;
      return [lo, hi + 1];
    };
    const [x0, x1] = bounds(col, W), [y0, y1] = bounds(row, H);
    const bw = x1 - x0, bh = y1 - y0;
    // muss nach mehreren Karten aussehen und nennenswert kleiner als das Foto sein, sonst bringt es nichts
    if (bw < W * 0.35 || bh < H * 0.35 || (bw > W * 0.95 && bh > H * 0.95)) return null;
    const k = src.width / W, mx = bw * 0.035, my = bh * 0.015;
    const x = Math.max(0, (x0 - mx) * k), y = Math.max(0, (y0 - my) * k);
    return { x, y, w: Math.min(src.width - x, (bw + 2 * mx) * k), h: Math.min(src.height - y, (bh + 2 * my) * k) };
  }

  /**
   * Schneidet die 9 Karten anhand der gelben Ränder aus (Zeilen/Spalten sind bei schräg
   * fotografierten Seiten unterschiedlich groß). null, wenn die Ränder nicht klar erkennbar sind.
   */
  function gridCells(page) {
    const W = 240, H = Math.max(1, Math.round(page.height * W / page.width));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(page, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    const m = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2];
      m[i] = r > 130 && gg > 100 && r - b > 70 && gg - b > 50 && Math.abs(r - gg) < 90 ? 1 : 0;
    }
    // Profil (Anteil gelber Pixel) entlang einer Achse innerhalb eines Streifens
    const prof = (vertical, a0, a1) => {
      const n = vertical ? H : W, out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let k = 0;
        for (let j = a0; j < a1; j++) k += vertical ? m[i * W + j] : m[j * W + i];
        out[i] = k / Math.max(1, a1 - a0);
      }
      return out;
    };
    // Zwischen zwei Karten liegen zwei gelbe Ränder dicht beieinander → Grenze in der Mitte;
    // die Außenkanten sind oft schwach (Schatten, Binderrand) und werden notfalls hochgerechnet.
    const splits = (p) => {
      const n = p.length, runs = [];
      for (let i = 0; i < n; i++) {
        if (p[i] < 0.3) continue;
        const last = runs[runs.length - 1];
        if (last && i - last[1] <= 1) last[1] = i; else runs.push([i, i]);
      }
      const mids = [];
      for (let i = 0; i < runs.length - 1; i++) {
        const A = runs[i], B = runs[i + 1];
        if (B[0] - A[1] <= n * 0.07 && A[1] - A[0] < n * 0.06 && B[1] - B[0] < n * 0.06) mids.push((A[0] + B[1]) / 2);
      }
      const pick = (exp) => mids.filter((v) => Math.abs(v - exp) < n * 0.15).sort((x, y) => Math.abs(x - exp) - Math.abs(y - exp))[0];
      const b1 = pick(n / 3), b2 = pick(n * 2 / 3);
      if (b1 == null || b2 == null || b2 - b1 < n * 0.2) return null;
      const pitch = b2 - b1;
      const first = runs.length ? runs[0][0] : -1, last = runs.length ? runs[runs.length - 1][1] : -1;
      const top = b1 - first >= pitch * 0.75 && b1 - first <= pitch * 1.35 ? first : Math.max(0, b1 - pitch * 1.05);
      const bot = last - b2 >= pitch * 0.7 && last - b2 <= pitch * 1.3 ? last + 1 : Math.min(n, b2 + pitch * 0.98);
      return [top, b1, b2, bot];
    };
    const rowsBy = [0, 1, 2].map((k) => splits(prof(true, Math.round(W * k / 3), Math.round(W * (k + 1) / 3))));
    const colsBy = [0, 1, 2].map((k) => splits(prof(false, Math.round(H * k / 3), Math.round(H * (k + 1) / 3))));
    if (rowsBy.filter(Boolean).length < 2 || colsBy.filter(Boolean).length < 2) return null;
    const fill = (arr) => arr.map((a) => a || arr.find(Boolean));
    const R = fill(rowsBy), C = fill(colsBy), k = page.width / W;
    const out = [];
    for (let r = 0; r < 3; r++) for (let col = 0; col < 3; col++) {
      const ys = R[col], xs = C[r];
      let x0 = xs[col], x1 = xs[col + 1], y0 = ys[r], y1 = ys[r + 1];
      const px = (x1 - x0) * 0.04, py = (y1 - y0) * 0.03;
      x0 = Math.max(0, x0 - px) * k; y0 = Math.max(0, y0 - py) * k;
      x1 = Math.min(W, x1 + px) * k; y1 = Math.min(H, y1 + py) * k;
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(x1 - x0)); cv.height = Math.max(1, Math.round(y1 - y0));
      cv.getContext('2d').drawImage(page, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height);
      cv.box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      out.push(cv);
    }
    return out;
  }

  async function readPage(page, onStep) {
    const step = (t) => onStep && onStep(t);
    // nur den Kartenbereich verwenden (Foto mit Rand drumherum)
    const area = findGrid(page);
    if (area) {
      const pc = document.createElement('canvas');
      pc.width = Math.round(area.w); pc.height = Math.round(area.h);
      pc.getContext('2d').drawImage(page, area.x, area.y, area.w, area.h, 0, 0, pc.width, pc.height);
      page = pc;
    }
    const found = new Array(9).fill(null);

    // 1) ganze Seite
    step('Seite wird gelesen …');
    const scale = Math.min(2.2, Math.max(0.5, 2400 / page.width));
    const big = document.createElement('canvas');
    big.width = Math.round(page.width * scale); big.height = Math.round(page.height * scale);
    const g = big.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(page, 0, 0, big.width, big.height);
    enhance(big);
    const lines = linesOf(await ocrData(big, '11'));
    const cands = [];
    for (const l of lines) {
      const m = species && species.length ? bestSpecies(wordsOf(l.text || ''), true) : null;
      if (!m) continue;
      const b = l.bbox;
      let hp = parseHp(l.text || '');
      if (!hp) {
        const right = lines.filter((o) => o !== l && o.bbox.x0 > b.x1 && o.bbox.x0 - b.x1 < (b.x1 - b.x0) * 3
          && Math.abs((o.bbox.y0 + o.bbox.y1) / 2 - (b.y0 + b.y1) / 2) < (b.y1 - b.y0));
        for (const o of right) { hp = parseHp(o.text || ''); if (hp) break; }
      }
      cands.push({ name: m.query, lang: m.lang, hp, d: m.d, line: (l.text || '').trim(), cx: (b.x0 + b.x1) / 2 / scale, cy: (b.y0 + b.y1) / 2 / scale, h: b.y1 - b.y0 });
    }
    // Kartennamen sind groß gedruckt – kleine Treffer (Attackentext, „Entwickelt sich aus …") verwerfen
    const maxH = cands.length ? Math.max(...cands.map((c) => c.h)) : 0;
    const cs = gridCells(page) || cells(page);
    const cellOf = (c) => {
      if (cs[0].box) {
        // Name steht oben in der Karte: Zelle, in deren oberer Hälfte der Mittelpunkt liegt
        let bi = -1, bd = Infinity;
        cs.forEach((cv, i) => {
          const b = cv.box;
          const dx = c.cx < b.x ? b.x - c.cx : c.cx > b.x + b.w ? c.cx - b.x - b.w : 0;
          const dy = c.cy < b.y ? b.y - c.cy : c.cy > b.y + b.h * 0.6 ? c.cy - b.y - b.h * 0.6 : 0;
          const dd = dx + dy;
          if (dd < bd) { bd = dd; bi = i; }
        });
        return bi;
      }
      const col = Math.min(2, Math.floor(c.cx / (page.width / 3)));
      // der Name steht oben auf der Karte: zur Zelle gehört, wessen Oberkante darüber liegt
      const row = Math.min(2, Math.floor((c.cy + page.height / 3 * 0.1) / (page.height / 3)));
      return row * 3 + col;
    };
    // alle Namen einer Zelle (auch kleine) merken – der Bildabgleich entscheidet später mit
    const seenIn = Array.from({ length: 9 }, () => []);
    cands.forEach((c) => {
      const l = seenIn[cellOf(c)];
      if (!l.some((x) => x.name === c.name)) l.push({ name: c.name, lang: c.lang });
      nearSpecies(wordsOf(c.line)).forEach((a) => { if (!l.some((x) => x.name === a.name)) l.push(a); });
    });
    cands.filter((c) => c.h >= maxH * 0.5).sort((a, b) => b.h - a.h || a.d - b.d).forEach((c) => {
      const i = cellOf(c);
      if (!found[i]) found[i] = c;
    });

    // 2) leere Zellen einzeln genauer lesen
    for (let i = 0; i < 9; i++) {
      if (found[i]) continue;
      step(`Karte ${i + 1}/9 wird gelesen …`);
      found[i] = await readCell(cs[i]).catch(() => null);
    }

    // 3) Sammlernummer je gefundener Karte (nur schnelle Versuche)
    const out = [];
    for (let i = 0; i < 9; i++) {
      const c = found[i];
      if (!c) continue;
      step(`Nummer ${out.length + 1} wird gelesen …`);
      const n = await readNumber(cs[i], 2).catch(() => ({ number: null, total: null }));
      const alts = [];
      (c.alts || []).concat(seenIn[i]).forEach((a) => { if (a.name !== c.name && !alts.some((x) => x.name === a.name)) alts.push(a); });
      out.push({ blank: false, name: c.name, lang: c.lang, hp: c.hp, exact: true, number: n.number, total: n.total, promo: !!n.promo, ocrLine: c.line, cell: i, alts: alts.slice(0, 6) });
    }
    out.cells = cs;
    out.area = area;
    return out;
  }

  window.Scanner = { Camera, init, readCard, readPage, matchName, loadSpecies, parseNumber, parseHp, _dev: { findGrid, gridCells, crop, enhance, binarize, ocr, ocrData, linesOf, bestSpecies, nearSpecies, wordsOf, readCell, cells } };
})();
