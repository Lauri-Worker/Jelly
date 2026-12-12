/* Kartenschatz – lokale Datenhaltung (localStorage) */
(function () {
  const KEY = 'kartenschatz.v1';

  const DEFAULT = () => ({
    currency: 'EUR',
    collections: [
      { id: 'meine', name: 'Meine Karten', icon: '🗂️' },
      { id: 'bulk', name: 'Bulk', icon: '📦' },
      { id: 'grale', name: 'Heilige Grale', icon: '🏆' },
      { id: 'wunsch', name: 'Will ich haben', icon: '⭐' },
      { id: 'tausch', name: 'Zum Tauschen', icon: '🔁' },
    ],
    cards: [],
  });

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || DEFAULT(); }
  catch { state = DEFAULT(); }
  if (!Array.isArray(state.collections) || !Array.isArray(state.cards)) state = DEFAULT();

  const listeners = new Set();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn(e); }
    listeners.forEach((fn) => fn(state));
  }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ICONS = ['📁', '💎', '🔥', '🌈', '⚡', '🌙', '🍀', '🎴', '🐉', '🧸'];

  window.Store = {
    get state() { return state; },
    onChange(fn) { listeners.add(fn); },
    uid,

    setCurrency(c) { state.currency = c; save(); },

    addCollection(name) {
      const c = { id: uid(), name: name.trim(), icon: ICONS[state.collections.length % ICONS.length] };
      state.collections.push(c); save(); return c;
    },
    removeCollection(id) {
      state.collections = state.collections.filter((c) => c.id !== id);
      state.cards = state.cards.filter((c) => c.collectionId !== id);
      save();
    },
    collection(id) { return state.collections.find((c) => c.id === id); },

    addCards(cards, collectionId) {
      const now = Date.now();
      cards.forEach((c, i) => state.cards.unshift({ ...c, uid: uid(), collectionId, addedAt: now - i }));
      save();
    },
    updateCard(uidv, patch) {
      const c = state.cards.find((x) => x.uid === uidv);
      if (c) { Object.assign(c, patch); save(); }
    },
    removeCard(uidv) { state.cards = state.cards.filter((c) => c.uid !== uidv); save(); },
    updatePrices(byId) {
      state.cards.forEach((c) => {
        const p = byId[c.cardId]; if (!p) return;
        if (p.finishes && p.finishes.length && window.CardAPI) { c.finishes = p.finishes; window.CardAPI.applyFinish(c, c.finish || 'normal'); return; }
        c.usd = p.usd; c.eur = p.eur; c.eurInfo = p.eurInfo || null; c.eurApprox = !!p.eurApprox; c.usdApprox = !!p.usdApprox;
      });
      save();
    },

    exportJSON() { return JSON.stringify(state, null, 2); },
    importJSON(text) {
      const d = JSON.parse(text);
      if (!Array.isArray(d.collections) || !Array.isArray(d.cards)) throw new Error('Ungültige Datei');
      state = d; save();
    },
    wipe() { state = DEFAULT(); save(); },
  };
})();
