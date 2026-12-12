/* Kartenschatz – Bildabgleich: vergleicht die fotografierte Karte mit den Kartenbildern der Datenbank.
 * Zweite Absicherung neben der Texterkennung: wählt unter mehreren Kandidaten (Versionen, ähnliche
 * Namen) den, dessen Bild am besten zum Foto passt. Läuft komplett im Browser. */
(function () {
  const DW = 16, DH = 22; // Vergleichsraster (Kartenformat ≈ 63:88)
  const refCache = new Map();
  let failures = 0, successes = 0;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  /**
   * Beschreibung eines Bildausschnitts: auf 16×22 verkleinert, Kanten (Struktur) und Farben,
   * jeweils normalisiert – unempfindlich gegen Helligkeit, Farbstich und leichte Unschärfe.
   */
  function describe(src, sx, sy, sw, sh) {
    // ganze Karte + Artwork (oberer Bildbereich – dort unterscheiden sich Karten und Versionen am meisten)
    return {
      full: grid(src, sx, sy, sw, sh, DW, DH),
      art: grid(src, sx + sw * ART.x, sy + sh * ART.y, sw * ART.w, sh * ART.h, AW, AH),
    };
  }
  const ART = { x: 0.07, y: 0.1, w: 0.86, h: 0.38 };
  const AW = 20, AH = 13;

  function grid(src, sx, sy, sw, sh, DW, DH) {
    const mw = DW * 4, mh = DH * 4;
    const mid = canvas(mw, mh);
    const mg = mid.getContext('2d', { willReadFrequently: true });
    mg.imageSmoothingQuality = 'high';
    mg.drawImage(src, sx, sy, sw, sh, 0, 0, mw, mh);
    const sm = canvas(DW, DH);
    const sg = sm.getContext('2d', { willReadFrequently: true });
    sg.imageSmoothingQuality = 'high';
    sg.drawImage(mid, 0, 0, DW, DH);
    const d = sg.getImageData(0, 0, DW, DH).data;
    const n = DW * DH;
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), L = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      R[i] = d[i * 4]; G[i] = d[i * 4 + 1]; B[i] = d[i * 4 + 2];
      L[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    }
    // Farbanteile (Chroma) statt absoluter Farben: weniger empfindlich für Licht/Weißabgleich
    const C1 = new Float32Array(n), C2 = new Float32Array(n);
    for (let i = 0; i < n; i++) { C1[i] = R[i] - G[i]; C2[i] = B[i] - (R[i] + G[i]) / 2; }
    // Kanten (horizontale + vertikale Helligkeitsunterschiede)
    const E = new Float32Array(n);
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
      const i = y * DW + x;
      const gx = x < DW - 1 ? L[i + 1] - L[i] : 0;
      const gy = y < DH - 1 ? L[i + DW] - L[i] : 0;
      E[i] = Math.sqrt(gx * gx + gy * gy);
    }
    return [norm(L), norm(C1), norm(C2), norm(E)];
  }
  function norm(a) {
    let m = 0;
    for (let i = 0; i < a.length; i++) m += a[i];
    m /= a.length;
    let v = 0;
    for (let i = 0; i < a.length; i++) { a[i] -= m; v += a[i] * a[i]; }
    v = Math.sqrt(v / a.length) || 1;
    for (let i = 0; i < a.length; i++) a[i] /= v;
    return a;
  }
  const W = [0.35, 0.2, 0.2, 0.25]; // Gewichte: Helligkeit, Farbe 1, Farbe 2, Kanten
  const ART_WEIGHT = 0.65;
  function similarity(a, b) {
    return (1 - ART_WEIGHT) * sim1(a.full, b.full) + ART_WEIGHT * sim1(a.art, b.art);
  }
  function sim1(a, b) {
    let s = 0;
    for (let k = 0; k < 4; k++) {
      const x = a[k], y = b[k];
      let dot = 0;
      for (let i = 0; i < x.length; i++) dot += x[i] * y[i];
      s += W[k] * (dot / x.length);
    }
    return s; // −1 … 1
  }

  /**
   * Beschreibungen mehrerer Ausschnitte des Fotos – die Karte sitzt nie exakt im Rahmen bzw. Binderfeld.
   * loose = true für Binderfelder (Karte irgendwo im Feld), sonst Karte füllt den Rahmen fast ganz.
   */
  function scanDescriptors(src, loose) {
    const out = [];
    const cw = src.width, ch = src.height;
    const scales = loose ? [0.78, 0.86, 0.94] : [0.9, 0.95, 1];
    const steps = loose ? [0, 0.33, 0.67, 1] : [0, 0.5, 1];
    // schräg fotografierte Karten wirken gestaucht → auch flachere Ausschnitte probieren
    const squash = [1, 0.92, 0.84];
    for (const s of scales) for (const q of squash) {
      let w = cw * s, h = w * 88 / 63 * q;
      if (h > ch) { h = ch * s; w = h / (88 / 63 * q); }
      for (const fy of steps) for (const fx of steps) {
        out.push(describe(src, (cw - w) * fx, (ch - h) * fy, w, h));
      }
    }
    return out;
  }

  function loadImage(url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('Bild nicht ladbar'));
      img.src = url;
    });
  }

  /** Beschreibung eines Datenbank-Kartenbilds (zwischengespeichert). null, wenn nicht verfügbar. */
  function refDescriptor(url) {
    if (!url) return Promise.resolve(null);
    if (!refCache.has(url)) {
      const p = (async () => {
        try {
          // nacheinander: direkt, mit Cache-Umgehung (falls das Bild schon ohne CORS-Freigabe im Browser-Cache liegt),
          // fehlendes deutsches Bild → englisches
          const tries = [url, url + (url.includes('?') ? '&' : '?') + 'cors=1'];
          if (url.includes('/de/')) tries.push(url.replace('/de/', '/en/'));
          let img = null;
          for (const u of tries) { try { img = await loadImage(u); break; } catch (e) { /* nächster Versuch */ } }
          if (!img) throw new Error('Bild nicht ladbar');
          const w = img.naturalWidth, h = img.naturalHeight;
          const dsc = describe(img, w * 0.015, h * 0.012, w * 0.97, h * 0.976);
          successes++;
          return dsc;
        } catch (e) {
          failures++;
          return null;
        }
      })();
      refCache.set(url, p);
    }
    return refCache.get(url);
  }

  function bestScore(scans, ref) {
    let best = -1;
    for (const s of scans) { const v = similarity(s, ref); if (v > best) best = v; }
    return best;
  }

  /**
   * Bewertet Kandidaten (Objekte mit .img) gegen das Foto.
   * Rückgabe: [{ cand, score }] absteigend sortiert; score null, wenn das Bild nicht ladbar war.
   */
  async function rank(photo, candidates, { loose = false, scans = null } = {}) {
    const sc = scans || scanDescriptors(photo, loose);
    const res = [];
    for (let i = 0; i < candidates.length; i += 8) {
      const chunk = candidates.slice(i, i + 8);
      const refs = await Promise.all(chunk.map((c) => refDescriptor(c.img)));
      chunk.forEach((c, j) => res.push({ cand: c, score: refs[j] ? bestScore(sc, refs[j]) : null }));
    }
    res.sort((a, b) => (b.score ?? -2) - (a.score ?? -2));
    return res;
  }

  window.ImageMatch = {
    describe, scanDescriptors, refDescriptor, rank, similarity,
    /** false, wenn Datenbankbilder (z. B. wegen fehlender Freigabe) nicht vergleichbar sind */
    get usable() { return !(failures >= 5 && successes === 0); },
  };
})();
