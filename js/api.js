/* Kartenschatz – Kartendaten & Preise über die Pokémon TCG API (api.pokemontcg.io) */
(function () {
  const BASE = 'https://api.pokemontcg.io/v2/cards';
  const SELECT = 'id,name,number,rarity,set,images,tcgplayer,cardmarket';
  const cache = new Map();

  function pickUsd(tcg) {
    const p = tcg && tcg.prices;
    if (!p) return null;
    const order = ['holofoil', 'normal', 'reverseHolofoil', '1stEditionHolofoil', 'unlimitedHolofoil', '1stEditionNormal', 'unlimited'];
    const keys = order.filter((k) => p[k]).concat(Object.keys(p).filter((k) => !order.includes(k)));
    for (const k of keys) {
      const v = p[k].market ?? p[k].mid ?? p[k].low;
      if (typeof v === 'number') return v;
    }
    return null;
  }
  function pickEur(cm) {
    const p = cm && cm.prices;
    if (!p) return null;
    const v = p.trendPrice || p.averageSellPrice || p.avg7 || p.avg30 || p.lowPrice;
    return typeof v === 'number' ? v : null;
  }

  function normalize(c) {
    return {
      cardId: c.id,
      name: c.name,
      number: c.number,
      rarity: c.rarity || '',
      setName: c.set ? c.set.name : '',
      setTotal: c.set ? (c.set.printedTotal || c.set.total) : null,
      setDate: c.set ? c.set.releaseDate : '',
      img: c.images ? c.images.small : '',
      imgLarge: c.images ? c.images.large : '',
      usd: pickUsd(c.tcgplayer),
      eur: pickEur(c.cardmarket),
      tcgUrl: c.tcgplayer ? c.tcgplayer.url : '',
      cmUrl: c.cardmarket ? c.cardmarket.url : '',
    };
  }

  async function query(q, pageSize = 30) {
    const key = q + '|' + pageSize;
    if (cache.has(key)) return cache.get(key);
    const url = `${BASE}?q=${encodeURIComponent(q)}&pageSize=${pageSize}&orderBy=-set.releaseDate&select=${SELECT}`;
    const p = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error('API-Fehler ' + r.status);
      const j = await r.json();
      return (j.data || []).map(normalize);
    });
    cache.set(key, p);
    p.catch(() => cache.delete(key));
    return p;
  }

  const esc = (s) => s.replace(/["\\]/g, '').trim();

  /** Freitextsuche: „Pikachu", „Glurak 4/102", „Charizard 4" */
  async function search(text) {
    const m = text.match(/(\d{1,3})\s*(?:\/\s*(\d{1,3}))?\s*$/);
    let name = text, number = null, total = null;
    if (m && m.index > 0) { name = text.slice(0, m.index); number = String(parseInt(m[1], 10)); total = m[2] ? parseInt(m[2], 10) : null; }
    name = esc(name);
    if (!name) return [];
    const nameQ = name.includes(' ') ? `name:"${name}*"` : `name:${name}*`;
    let res = [];
    if (number) {
      res = await query(`${nameQ} number:${number}`);
      if (total) { const f = res.filter((c) => c.setTotal === total); if (f.length) res = f; }
    }
    if (!res.length) res = await query(nameQ);
    if (!res.length && !name.includes(' ')) res = await query(`name:*${name}*`);
    return res;
  }

  /** Treffer für eine Scan-Erkennung (Name + evtl. Nummer) */
  async function identify({ name, number, total, ocrLine }) {
    const word = esc(name).split(/\s+/).sort((a, b) => b.length - a.length)[0];
    if (!word) return null;
    let res = [];
    if (number) {
      res = await query(`name:*${word}* number:${number}`, 50);
      if (total && res.length > 1) {
        const f = res.filter((c) => c.setTotal === total);
        if (f.length) res = f;
      }
    }
    if (!res.length) res = await query(`name:*${word}*`, 50);
    if (!res.length) return null;
    // bevorzugt den Namen, der der erkannten Zeile am nächsten ist (z. B. „Dubwool V" statt „Dubwool")
    const line = (ocrLine || name).toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
    const score = (c) => {
      const n = c.name.toLowerCase().replace(/[^a-z0-9 ]/g, ' ');
      let s = 0;
      n.split(/\s+/).filter(Boolean).forEach((t) => { if (new RegExp('\\b' + t + '\\b').test(line)) s += t.length; else s -= 2; });
      return s;
    };
    res = res.slice().sort((a, b) => score(b) - score(a));
    return { best: res[0], options: res };
  }

  /** Alle Drucke mit exakt diesem Namen */
  function versions(name) { return query(`name:"${esc(name)}"`, 60); }

  /** Aktuelle Preise für eine Liste von IDs */
  async function prices(ids) {
    const out = {};
    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      const res = await query('(' + chunk.map((id) => `id:"${esc(id)}"`).join(' OR ') + ')', 20);
      res.forEach((c) => { out[c.cardId] = { usd: c.usd, eur: c.eur }; });
    }
    return out;
  }

  window.CardAPI = { search, identify, versions, prices };
})();
