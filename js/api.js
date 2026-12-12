/* Kartenschatz – Kartendaten & Preise über TCGdex (api.tcgdex.net, kostenlos, ohne Schlüssel)
 * Deutsche und englische Karten; Preise von Cardmarket (€) und TCGplayer ($). */
(function () {
  const BASE = window.KS_API || 'https://api.tcgdex.net/v2/';
  const listCache = new Map();
  const cardCache = new Map();

  async function getJSON(url) {
    const r = await fetch(url);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Kartendatenbank antwortet nicht (' + r.status + ')');
    return r.json();
  }

  /** Kartenliste (nur id, localId, name, image). Filter sind „enthält"-Suchen. */
  function list(lang, params) {
    const u = new URL(BASE + lang + '/cards');
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    u.searchParams.set('pagination:itemsPerPage', '250');
    const key = u.toString();
    if (!listCache.has(key)) {
      const p = getJSON(key).then((d) => (Array.isArray(d) ? d : []));
      listCache.set(key, p);
      p.catch(() => listCache.delete(key));
    }
    return listCache.get(key);
  }

  /* ---------- Preise ---------- */
  const num = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : null);
  const median = (vals) => {
    const v = vals.filter((x) => x != null).sort((a, b) => a - b);
    if (!v.length) return null;
    return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  };
  /**
   * Cardmarket-Wert: Mittelwert (Median) aus Trend, 7- und 30-Tage-Durchschnitt.
   * Der Trend allein schlägt bei selten verkauften Karten durch einzelne teure Verkäufe stark aus.
   */
  function pickEur(cm) {
    if (!cm) return null;
    return median([num(cm.trend), num(cm.avg7), num(cm.avg30)]) ?? num(cm.avg) ?? num(cm.low)
      ?? median([num(cm['trend-holo']), num(cm['avg7-holo']), num(cm['avg30-holo'])]) ?? num(cm['avg-holo']) ?? num(cm['low-holo']);
  }
  function eurDetails(cm) {
    if (!cm) return null;
    const d = { low: num(cm.low), trend: num(cm.trend), avg7: num(cm.avg7), avg30: num(cm.avg30) };
    return Object.values(d).some((x) => x != null) ? d : null;
  }
  function pickUsd(tp) {
    if (!tp) return null;
    const order = ['holofoil', 'normal', 'reverse-holofoil', 'reverseHolofoil', '1st-edition-holofoil', '1st-edition', 'unlimited-holofoil', 'unlimited'];
    const keys = order.filter((k) => tp[k] && typeof tp[k] === 'object')
      .concat(Object.keys(tp).filter((k) => !order.includes(k) && tp[k] && typeof tp[k] === 'object'));
    for (const k of keys) {
      const v = tp[k];
      const p = num(v.marketPrice) ?? num(v.market) ?? num(v.midPrice) ?? num(v.mid) ?? num(v.lowPrice) ?? num(v.low);
      if (p) return p;
    }
    return null;
  }

  function normalize(c, lang) {
    const pr = c.pricing || {};
    const img = c.image || '';
    const name = c.name || '';
    return {
      cardId: c.id,
      lang,
      name,
      number: c.localId || '',
      rarity: c.rarity || '',
      hp: typeof c.hp === 'number' ? c.hp : parseInt(c.hp, 10) || null,
      setName: c.set ? c.set.name : '',
      setTotal: c.set && c.set.cardCount ? c.set.cardCount.official || null : null,
      img: img ? img + '/low.webp' : '',
      imgLarge: img ? img + '/high.webp' : '',
      usd: pickUsd(pr.tcgplayer),
      eur: pickEur(pr.cardmarket),
      eurInfo: eurDetails(pr.cardmarket),
      cmUrl: 'https://www.cardmarket.com/de/Pokemon/Products/Search?searchString=' + encodeURIComponent(name),
      tcgUrl: 'https://www.tcgplayer.com/search/pokemon/product?q=' + encodeURIComponent(name),
    };
  }

  /** Vollständige Karte inkl. Set und Preisen. */
  function card(lang, id, fresh = false) {
    const key = lang + '/' + id;
    if (fresh) cardCache.delete(key);
    if (!cardCache.has(key)) {
      const p = (async () => {
        const c = await getJSON(BASE + lang + '/cards/' + encodeURIComponent(id));
        if (!c) return null;
        const n = normalize(c, lang);
        // Fehlende Preise/Bilder (manche deutschen Einträge) aus dem englischen Datensatz ergänzen
        if (lang !== 'en' && (n.eur == null && n.usd == null || !n.img)) {
          const e = await getJSON(BASE + 'en/cards/' + encodeURIComponent(id)).catch(() => null);
          if (e) {
            const en = normalize(e, 'en');
            if (n.eur == null) { n.eur = en.eur; n.eurInfo = en.eurInfo; }
            if (n.usd == null) n.usd = en.usd;
            if (!n.img) { n.img = en.img; n.imgLarge = en.imgLarge; }
            if (!n.setName) n.setName = en.setName;
            if (!n.setTotal) n.setTotal = en.setTotal;
          }
        }
        return n;
      })();
      cardCache.set(key, p);
      p.catch(() => cardCache.delete(key));
    }
    return cardCache.get(key);
  }

  /* ---------- Reihenfolge: neuere Serien zuerst ---------- */
  const SERIES = ['me', 'sv', 'swsh', 'sm', 'xy', 'bw', 'hgss', 'pl', 'dp', 'ex', 'ecard', 'neo', 'gym', 'base'];
  function age(id) {
    const s = String(id).toLowerCase();
    const i = SERIES.findIndex((p) => new RegExp('^' + p + '(\\d|p|-|\\.)').test(s));
    return i < 0 ? SERIES.length : i;
  }
  const newestFirst = (a, b) => age(a.id) - age(b.id) || (b.id > a.id ? 1 : -1);

  async function details(lang, resumes, max) {
    const picked = resumes.slice(0, max);
    const out = [];
    for (let i = 0; i < picked.length; i += 8) {
      const chunk = await Promise.all(picked.slice(i, i + 8).map((r) => card(lang, r.id).catch(() => null)));
      chunk.forEach((c) => c && out.push(c));
    }
    return out;
  }

  const clean = (s) => String(s).replace(/[♀♂]/g, '').replace(/\s+/g, ' ').trim();
  const sameNum = (localId, n) => parseInt(String(localId).replace(/\D/g, ''), 10) === parseInt(n, 10);

  /** Freitextsuche: „Glurak", „Pikachu 25", „Charizard 4/102" – deutsch und englisch. */
  async function search(text) {
    const m = text.match(/(\d{1,3})\s*(?:\/\s*(\d{1,3}))?\s*$/);
    let name = text, number = null, total = null;
    if (m && m.index > 0) { name = text.slice(0, m.index); number = m[1]; total = m[2] ? parseInt(m[2], 10) : null; }
    name = clean(name);
    if (name.length < 2) return [];
    const langs = ['de', 'en'];
    const lists = await Promise.all(langs.map((l) => list(l, number ? { name, localId: String(parseInt(number, 10)) } : { name }).catch(() => [])));
    const all = [];
    const seen = new Set();
    for (let i = 0; i < langs.length; i++) {
      let rs = lists[i];
      if (number) rs = rs.filter((r) => sameNum(r.localId, number));
      rs.sort(newestFirst);
      for (const r of rs) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        all.push({ lang: langs[i], r });
      }
    }
    const res = [];
    for (let i = 0; i < Math.min(all.length, 36); i += 8) {
      const chunk = await Promise.all(all.slice(i, i + 8).map((x) => card(x.lang, x.r.id).catch(() => null)));
      chunk.forEach((c) => c && res.push(c));
    }
    if (total) { const f = res.filter((c) => c.setTotal === total); if (f.length) return f; }
    return res;
  }

  /** Treffer für eine Scan-Erkennung: { name, lang, number, total, hp, ocrLine } */
  async function identify({ name, lang = 'de', number, total, hp, ocrLine }) {
    name = clean(name);
    if (!name) return null;
    const langs = lang === 'en' ? ['en', 'de'] : [lang, 'en'];
    for (const l of langs) {
      const rs = await list(l, { name });
      if (!rs.length) continue;
      // bevorzugt den Namen, der der erkannten Zeile am nächsten ist (z. B. „Wolly V" statt „Wolly")
      const line = ' ' + String(ocrLine || name).toLowerCase().replace(/[^a-z0-9äöüß ]/g, ' ') + ' ';
      const score = (r) => {
        let sc = 0;
        r.name.toLowerCase().replace(/[^a-z0-9äöüß ]/g, ' ').split(/\s+/).filter(Boolean)
          .forEach((t) => { sc += line.includes(' ' + t + ' ') ? t.length : -2; });
        return sc;
      };
      let pool = rs, byNumber = false;
      if (number) {
        const byNum = rs.filter((r) => sameNum(r.localId, number));
        if (byNum.length) { pool = byNum; byNumber = true; }
      }
      // ohne Nummer: KP-Filter der Datenbank versuchen (schränkt z. B. 40 Giratina auf wenige ein)
      if (!byNumber && hp) {
        const withHp = await list(l, { name, hp: 'eq:' + hp }).catch(() => []);
        if (withHp.length && withHp.length < rs.length) pool = withHp;
      }
      pool = pool.slice().sort((a, b) => score(b) - score(a) || newestFirst(a, b));
      let cards = await details(l, pool, byNumber ? 12 : hp ? 24 : 6);
      if (!cards.length) continue;
      if (hp) {
        const f = cards.filter((c) => c.hp === hp);
        if (f.length) cards = f.concat(cards.filter((c) => !f.includes(c)));
      }
      if (total) {
        const f = cards.filter((c) => c.setTotal === total);
        if (f.length) cards = f.concat(cards.filter((c) => !f.includes(c)));
      }
      return { best: cards[0], options: cards };
    }
    return null;
  }

  /** Grundname ohne Zusätze: „Giratina ◇" / „Wolly V" / „Glurak-ex" → „Giratina" / „Wolly" / „Glurak" */
  function baseName(name) {
    let n = clean(name).replace(/[◇☆★δ]/g, ' ').trim();
    let prev;
    do {
      prev = n;
      n = n.replace(/[\s-]+(V|VMAX|VSTAR|V-UNION|ex|EX|GX|BREAK|LV\.?\s?X|Prism(a)?[- ]?Stern?|Star|Prime|LEGEND)$/i, '').trim();
    } while (n !== prev);
    return n || clean(name);
  }

  /** Alle Drucke und Varianten eines Pokémon (nur Kurzdaten, sofort; Details mit card()). */
  async function variants(name, lang = 'de') {
    const base = baseName(name);
    const rs = await list(lang, { name: base }).catch(() => []);
    return rs.slice().sort(newestFirst);
  }

  /**
   * Kandidaten für den Bildabgleich: alle Drucke eines Namens (Grundname, also auch ◇/V/ex …),
   * passende Nummer und KP zuerst. Rückgabe: [{ id, lang, name, localId, img }] – img kann fehlen.
   */
  async function candidates({ name, lang = 'de', number, hp, max = 36 }) {
    const base = baseName(name);
    const langs = lang === 'en' ? ['en'] : [lang, 'en'];
    for (const l of langs) {
      const rs = await list(l, { name: base }).catch(() => []);
      if (!rs.length) continue;
      const sorted = rs.slice().sort(newestFirst);
      const first = [];
      if (number) sorted.forEach((r) => { if (sameNum(r.localId, number)) first.push(r); });
      if (hp) {
        const withHp = await list(l, { name: base, hp: 'eq:' + hp }).catch(() => []);
        withHp.slice().sort(newestFirst).forEach((r) => { if (!first.some((x) => x.id === r.id)) first.push(r); });
      }
      const all = first.concat(sorted.filter((r) => !first.includes(r) && !first.some((x) => x.id === r.id)));
      return all.slice(0, max).map((r) => ({ id: r.id, lang: l, name: r.name, localId: r.localId, img: r.image ? r.image + '/low.webp' : null }));
    }
    return [];
  }

  /** Aktuelle Preise für gespeicherte Karten: [{cardId, lang}] → { id: {usd, eur} } */
  async function prices(items) {
    const out = {};
    for (let i = 0; i < items.length; i += 8) {
      const chunk = items.slice(i, i + 8);
      const res = await Promise.all(chunk.map((it) => card(it.lang || 'en', it.cardId, true).catch(() => null)));
      res.forEach((c, j) => { if (c) out[chunk[j].cardId] = { usd: c.usd, eur: c.eur, eurInfo: c.eurInfo }; });
    }
    return out;
  }

  window.CardAPI = { search, identify, variants, candidates, card, baseName, prices };
})();
