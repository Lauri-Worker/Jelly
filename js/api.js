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

  const isPocket = (id) => /^(A\d|B\d|P-A)/.test(String(id));

  /**
   * Ersatzbild, wenn TCGdex für eine (meist ältere oder Promo-)Karte kein Bild hat:
   * pokemontcg.io-Bildarchiv – gleiche Set-Kürzel, bis auf ein paar Ausnahmen.
   */
  const PTCG_SET = { hgssp: 'hsp', 'swsh4.5sv': 'swsh45sv', 'sm3.5': 'sm35', 'sm7.5': 'sm75', 'swsh3.5': 'swsh35',
    'swsh12.5': 'swsh12pt5', 'swsh12.5gg': 'swsh12pt5gg', 'swsh4.5': 'swsh45', 'cel25cc': 'cel25c', 'sv03.5': 'sv3pt5',
    'sv04.5': 'sv4pt5', 'sv06.5': 'sv6pt5', 'sv08.5': 'sv8pt5', 'ex5.5': 'ex5pt5' };
  function fallbackImg(id, large) {
    const s = String(id);
    const i = s.lastIndexOf('-');
    if (i < 1) return '';
    let set = s.slice(0, i), loc = s.slice(i + 1);
    if (/^tk-|^\d{4}|^mfb|^fut|^jumbo|^wp$|^si1$|^sp$|^ru1$|^rc$|^dc1$|^miscp$/.test(set) || isPocket(set)) return '';
    set = PTCG_SET[set] || set.replace(/^sv0(\d)/, 'sv$1');
    if (/^\d+$/.test(loc)) loc = String(parseInt(loc, 10));
    return `https://images.pokemontcg.io/${set}/${loc}${large ? '_hires' : ''}.png`;
  }
  /** Bild einer Kurzkarte aus einer Liste (TCGdex oder Ersatz). */
  const imgOf = (r) => (r.image ? r.image + '/low.webp' : fallbackImg(r.id));

  /* ---------- Deutsche ↔ englische Namen (für Karten, die nur im englischen Datensatz stehen) ---------- */
  let namesP = null;
  function names() {
    if (!namesP) namesP = fetch('data/names.json').then((r) => r.json()).catch(() => ({ de: [], en: [] }));
    return namesP;
  }
  const foldName = (n) => String(n).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  async function otherName(name, toLang) {
    const N = await names();
    const from = toLang === 'en' ? N.de : N.en, to = toLang === 'en' ? N.en : N.de;
    const k = foldName(name);
    const i = (from || []).findIndex((x) => foldName(x) === k);
    return i >= 0 && to[i] ? to[i] : name;
  }

  /** Kartenliste (nur id, localId, name, image). Filter sind „enthält"-Suchen. */
  function list(lang, params) {
    const u = new URL(BASE + lang + '/cards');
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    u.searchParams.set('pagination:itemsPerPage', '250');
    const key = u.toString();
    if (!listCache.has(key)) {
      // TCG-Pocket-Karten (nur digital, Sets A1…, B1…, P-A) ausblenden
      const p = getJSON(key).then((d) => (Array.isArray(d) ? d.filter((r) => !isPocket(r.id)) : []));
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
  // Ausreißer-Schutz: liegen Trend/Durchschnitte weit über dem günstigsten Angebot (einzelne teure,
  // z. B. gradierte Verkäufe), zählen nur Werte in der Nähe des Angebots – sonst wird z. B. aus 2 € schnell 40 €.
  // h = '' → die Karte selbst, h = '-holo' → Reverse-Holo-Ausführung (so führt Cardmarket die Felder)
  function cmValue(cm, h) {
    if (!cm) return null;
    const low = num(cm['low' + h]);
    const main = [num(cm['trend' + h]), num(cm['avg7' + h]), num(cm['avg30' + h])];
    const v = median(main);
    if (v == null || low == null || low < 0.05 || v <= low * 8 || v - low < 3) return v ?? num(cm['avg' + h]) ?? low;
    const near = main.concat([num(cm['avg1' + h]), num(cm['avg' + h])]).filter((x) => x != null && x <= low * 8);
    return median(near) ?? low;
  }
  function pickEur(cm) { return cmValue(cm, '') ?? cmValue(cm, '-holo'); }
  function eurDetails(cm, h = '') {
    if (!cm) return null;
    const d = { low: num(cm['low' + h]), trend: num(cm['trend' + h]), avg7: num(cm['avg7' + h]), avg30: num(cm['avg30' + h]) };
    return Object.values(d).some((x) => x != null) ? d : null;
  }
  const tpPrice = (v) => (v && typeof v === 'object' ? num(v.marketPrice) ?? num(v.market) ?? num(v.midPrice) ?? num(v.mid) ?? num(v.lowPrice) ?? num(v.low) : null);
  /**
   * Ausführungen einer Karte mit eigenen Preisen: die Karte selbst (normal bzw. Holo-Rare),
   * Reverse Holo („glänzende" Version gewöhnlicher Karten) und – bei alten Karten – 1. Edition.
   */
  function finishesOf(c) {
    const pr = c.pricing || {}, cm = pr.cardmarket, tp = pr.tcgplayer || {}, v = c.variants || {};
    const out = [];
    // Holo-Rare? Die Varianten-Angaben von TCGdex sind oft unvollständig – TCGplayer führt Holo-Karten
    // zuverlässiger als „holofoil" (ohne „normal"), daher hat das Vorrang.
    const tpHolo = tpPrice(tp.holofoil) != null, tpNormal = tpPrice(tp.normal) != null;
    const baseIsHolo = (tpHolo && !tpNormal) || (!tpNormal && v.holo && !v.normal) || /holo/i.test(c.rarity || '') && !/reverse/i.test(c.rarity || '');
    const baseUsd = tpPrice(tp.normal) ?? tpPrice(tp.holofoil) ?? tpPrice(tp.unlimited) ?? tpPrice(tp['unlimited-holofoil']) ?? tpPrice(tp.unlimitedHolofoil);
    out.push({ key: 'normal', label: baseIsHolo ? 'Holo' : 'Normal', eur: cmValue(cm, ''), eurInfo: eurDetails(cm, ''), usd: baseUsd });
    const revUsd = tpPrice(tp['reverse-holofoil']) ?? tpPrice(tp.reverseHolofoil);
    const revEur = cmValue(cm, '-holo');
    // Reverse Holo nur, wenn es die Ausführung laut Datenbank gibt oder ein Preis dafür existiert
    // (bei reinen Holo-Karten sind die „-holo"-Felder von Cardmarket unzuverlässig)
    if (v.reverse || revUsd != null || (revEur != null && !baseIsHolo && !c.variants)) {
      out.push({ key: 'reverse', label: 'Reverse Holo', eur: revEur, eurInfo: eurDetails(cm, '-holo'), usd: revUsd });
    }
    if (!baseIsHolo && tpHolo && tpNormal) {
      out.push({ key: 'holo', label: 'Holo', eur: null, eurInfo: null, usd: tpPrice(tp.holofoil) });
    }
    const fe = tpPrice(tp['1st-edition-holofoil']) ?? tpPrice(tp['1st-edition']) ?? tpPrice(tp['1stEditionHolofoil']) ?? tpPrice(tp['1stEdition']);
    if (fe != null) out.push({ key: 'first', label: '1. Edition', eur: null, eurInfo: null, usd: fe });
    return out;
  }
  /** Ausführung wählen: setzt eur/usd/eurInfo der Karte auf die Preise dieser Ausführung. */
  function applyFinish(card, key) {
    const list = card.finishes || [];
    const f = list.find((x) => x.key === key) || list[0];
    if (!f) return card;
    card.finish = f.key;
    card.finishLabel = f.label;
    card.eur = f.eur; card.usd = f.usd; card.eurInfo = f.eurInfo;
    card.eurApprox = false; card.usdApprox = false;
    if (card.eur == null && card.usd != null) { card.eur = Math.round(card.usd * USD_TO_EUR * 100) / 100; card.eurApprox = true; }
    else if (card.usd == null && card.eur != null) { card.usd = Math.round(card.eur / USD_TO_EUR * 100) / 100; card.usdApprox = true; }
    return card;
  }
  /** grober Umrechnungskurs, nur wenn eine Börse gar keinen Preis hat (Anzeige mit „≈") */
  const USD_TO_EUR = 0.86;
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
    const fb = img ? '' : fallbackImg(c.id);
    return {
      cardId: c.id,
      lang,
      name,
      number: c.localId || '',
      rarity: c.rarity || '',
      hp: typeof c.hp === 'number' ? c.hp : parseInt(c.hp, 10) || null,
      setName: c.set ? c.set.name : '',
      setTotal: c.set && c.set.cardCount ? c.set.cardCount.official || null : null,
      img: img ? img + '/low.webp' : fb,
      imgLarge: img ? img + '/high.webp' : (fb ? fallbackImg(c.id, true) : ''),
      usd: pickUsd(pr.tcgplayer),
      eur: pickEur(pr.cardmarket),
      eurInfo: eurDetails(pr.cardmarket),
      finishes: finishesOf(c),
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
        const pr = c.pricing || {};
        if (lang !== 'en' && (!pr.cardmarket || !pr.tcgplayer || !n.img || !n.img.includes('tcgdex'))) {
          const e = await getJSON(BASE + 'en/cards/' + encodeURIComponent(id)).catch(() => null);
          if (e) {
            const en = normalize(e, 'en');
            if (n.eur == null) { n.eur = en.eur; n.eurInfo = en.eurInfo; }
            if (n.usd == null) n.usd = en.usd;
            // Ausführungen aus beiden Datensätzen zusammen berechnen (Cardmarket/TCGplayer fehlen mal hier, mal da)
            const ep = e.pricing || {};
            n.finishes = finishesOf({ variants: c.variants || e.variants, rarity: e.rarity || c.rarity,
              pricing: { cardmarket: pr.cardmarket || ep.cardmarket, tcgplayer: pr.tcgplayer || ep.tcgplayer } });
            const tc = (u) => !!u && u.includes('tcgdex');
            if (!n.img || (tc(en.img) && !tc(n.img))) { n.img = en.img || n.img; n.imgLarge = en.imgLarge || n.imgLarge; }
            if (!n.setName) n.setName = en.setName;
            if (!n.setTotal) n.setTotal = en.setTotal;
          }
        }
        // Standard: die Karte selbst; nur eine Börse hat einen Preis → grob umrechnen (als ungefähr markiert)
        applyFinish(n, 'normal');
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
  // „58" passt zu „058"; Promo-Codes („HGSS21", „SM42") müssen genau passen
  const sameNum = (localId, n) => {
    const a = String(localId).toUpperCase().replace(/\s/g, ''), b = String(n).toUpperCase().replace(/\s/g, '');
    if (/[A-Z]/.test(b)) return a === b || a.replace(/^([A-Z]+)0+/, '$1') === b.replace(/^([A-Z]+)0+/, '$1');
    return !/[A-Z]/.test(a) && parseInt(a, 10) === parseInt(b, 10);
  };

  /** Freitextsuche: „Glurak", „Pikachu 25", „Charizard 4/102" – deutsch und englisch. */
  async function search(text) {
    const m = text.match(/(\d{1,3})\s*(?:\/\s*(\d{1,3}))?\s*$/);
    let name = text, number = null, total = null;
    if (m && m.index > 0) { name = text.slice(0, m.index); number = m[1]; total = m[2] ? parseInt(m[2], 10) : null; }
    name = clean(name);
    if (name.length < 2) return [];
    const langs = ['de', 'en'];
    const enName = await otherName(name, 'en');
    const lists = await Promise.all(langs.map((l) => {
      const nm = l === 'en' ? enName : name;
      return list(l, number ? { name: nm, localId: String(parseInt(number, 10)) } : { name: nm }).catch(() => []);
    }));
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
    let langs = lang === 'en' ? ['en', 'de'] : [lang, 'en'];
    const nameIn = async (l) => (l === lang ? name : otherName(name, l));
    // gelesene Nummer zuerst in allen Sprachen suchen (manche Promos gibt es nur im englischen Datensatz)
    if (number) {
      for (const l of langs) {
        const rs = await list(l, { name: await nameIn(l) }).catch(() => []);
        if (rs.some((r) => sameNum(r.localId, number))) { langs = [l].concat(langs.filter((x) => x !== l)); break; }
      }
    }
    for (const l of langs) {
      const nm = await nameIn(l);
      const rs = await list(l, { name: nm });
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
        const withHp = await list(l, { name: nm, hp: 'eq:' + hp }).catch(() => []);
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
    return (await listBoth(name, lang)).sort(newestFirst);
  }
  /** Alle Drucke eines Grundnamens aus deutschem und englischem Datensatz (ohne Doppelte), mit .lang */
  async function listBoth(name, lang = 'de') {
    const base = baseName(name);
    const other = lang === 'en' ? 'de' : 'en';
    const [a, b] = await Promise.all([
      list(lang, { name: base }).catch(() => []),
      otherName(base, other).then((n) => list(other, { name: n })).catch(() => []),
    ]);
    const out = a.map((r) => ({ ...r, lang }));
    const seen = new Set(out.map((r) => r.id));
    b.forEach((r) => { if (!seen.has(r.id)) out.push({ ...r, lang: other }); });
    return out;
  }

  /**
   * Kandidaten für den Bildabgleich: alle Drucke eines Namens (Grundname, also auch ◇/V/ex …),
   * passende Nummer und KP zuerst. Rückgabe: [{ id, lang, name, localId, img }] – img kann fehlen.
   */
  async function candidates({ name, lang = 'de', number, hp, max = 36 }) {
    const all = await listBoth(name, lang);
    if (!all.length) return [];
    const sorted = all.slice().sort(newestFirst);
    const first = [];
    if (number) sorted.forEach((r) => { if (sameNum(r.localId, number)) first.push(r); });
    if (hp) {
      const withHp = await list(lang, { name: baseName(name), hp: 'eq:' + hp }).catch(() => []);
      withHp.slice().sort(newestFirst).forEach((r) => { if (!first.some((x) => x.id === r.id)) first.push({ ...r, lang }); });
    }
    const rest = sorted.filter((r) => !first.some((x) => x.id === r.id));
    return first.concat(rest).slice(0, max).map((r) => ({ id: r.id, lang: r.lang, name: r.name, localId: r.localId, img: imgOf(r),
      numberMatch: !!(number && sameNum(r.localId, number)) }));
  }

  /** Aktuelle Preise für gespeicherte Karten: [{cardId, lang}] → { id: {usd, eur} } */
  async function prices(items) {
    const out = {};
    for (let i = 0; i < items.length; i += 8) {
      const chunk = items.slice(i, i + 8);
      const res = await Promise.all(chunk.map((it) => card(it.lang || 'en', it.cardId, true).catch(() => null)));
      res.forEach((c, j) => { if (c) out[chunk[j].cardId] = { finishes: c.finishes, usd: c.usd, eur: c.eur, eurInfo: c.eurInfo, eurApprox: c.eurApprox, usdApprox: c.usdApprox }; });
    }
    return out;
  }

  window.CardAPI = { search, identify, variants, candidates, card, baseName, prices, imgOf, sameNum, applyFinish };
})();
