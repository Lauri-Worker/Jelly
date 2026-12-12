/* Kartenschatz – Oberfläche */
(function () {
  const $ = (s) => document.querySelector(s);
  const S = window.Store;

  /* ---------------- Hilfen ---------------- */
  const fmtCache = {};
  function fmt(v, cur = S.state.currency) {
    if (v == null || isNaN(v)) return '–';
    fmtCache[cur] = fmtCache[cur] || new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur });
    return fmtCache[cur].format(v);
  }
  const priceOf = (c) => (S.state.currency === 'EUR' ? c.eur : c.usd);
  /** Preis für Kacheln: „≈" wenn aus der anderen Währung umgerechnet, „kein Preis" wenn die Datenbank keinen hat */
  function priceLabel(c) {
    const v = priceOf(c);
    if (v == null) return '<span class="noprice">kein Preis</span>';
    const approx = S.state.currency === 'EUR' ? c.eurApprox : c.usdApprox;
    return (approx ? '≈ ' : '') + fmt(v);
  }
  const sum = (list) => list.reduce((a, c) => a + (priceOf(c) || 0), 0);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  let toastT;
  function toast(msg, ms = 2200) {
    const t = $('#toast');
    t.textContent = msg; t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms);
  }

  // Fehlt ein deutsches Kartenbild, das englische nehmen
  const IMG_FALLBACK = "if(this.src.indexOf('/de/')>0){this.src=this.src.replace('/de/','/en/')}else{this.onerror=null;this.style.visibility='hidden'}";
  function tileHTML(c, extra = '') {
    const unsure = c._unsure ? '<span class="unsure" title="Bild passt nicht sicher – bitte prüfen">?</span>' : '';
    const fin = c.finish && c.finish !== 'normal' ? `<span class="finish-badge">✨ ${esc(c.finishLabel || c.finish)}</span>` : '';
    return `<div class="img">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" onerror="${IMG_FALLBACK}">` : ''}${unsure}${fin}${extra}</div>
      <div class="name">${esc(c.name)}</div>
      <div class="meta">${esc(c.setName) || '&nbsp;'}</div>
      <div class="meta num">${c.number ? 'Nr. ' + esc(c.number) + (c.setTotal ? '/' + esc(c.setTotal) : '') : '&nbsp;'}</div>
      <div class="price">${priceLabel(c)}</div>`;
  }

  /** Auswahl der Ausführung (Normal / Reverse Holo / …) mit dem Preis jeder Ausführung */
  function finishPickerHTML(c) {
    const list = c.finishes || [];
    if (list.length < 2) return list.length ? `<p class="finish-note">Diese Karte gibt es laut Datenbank nur als ${esc(list[0].label)}.</p>` : '';
    return `<div class="finish-pick" role="group" aria-label="Ausführung">${list.map((f) => {
      const tmp = window.CardAPI.applyFinish({ finishes: list }, f.key);
      return `<button type="button" data-finish="${esc(f.key)}" class="${(c.finish || 'normal') === f.key ? 'on' : ''}">
        <span>${f.label === 'Normal' ? '' : '✨ '}${esc(f.label)}</span><strong>${priceLabel(tmp)}</strong></button>`;
    }).join('')}</div>`;
  }

  /* ---------------- Sheets ---------------- */
  const stack = [];
  function openSheet(id) {
    const el = document.getElementById(id);
    if (stack.includes(id)) return;
    stack.push(id);
    el.hidden = false;
    syncBackdrop();
  }
  function closeSheet(id = stack[stack.length - 1]) {
    if (!id) return;
    const i = stack.indexOf(id);
    if (i >= 0) stack.splice(i, 1);
    document.getElementById(id).hidden = true;
    syncBackdrop();
    if (id === 'sheet-review' || id === 'sheet-search') resumeScan();
  }
  function syncBackdrop() {
    const top = stack[stack.length - 1];
    const b = $('#backdrop');
    b.hidden = !top || document.getElementById(top).classList.contains('full');
    b.style.zIndex = 30;
    // Backdrop direkt unter dem obersten Sheet
    stack.forEach((id, i) => (document.getElementById(id).style.zIndex = 31 + i * 2));
    if (top) b.style.zIndex = 30 + (stack.length - 1) * 2;
  }
  $('#backdrop').addEventListener('click', () => closeSheet());
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeSheet(b.closest('.sheet').id)));

  /* ---------------- Startseite ---------------- */
  let activeColl = 'all';
  let filterText = '';
  let sortMode = 'new';

  function renderHome() {
    const st = S.state;
    const inColl = activeColl === 'all' ? st.cards : st.cards.filter((c) => c.collectionId === activeColl);
    const coll = S.collection(activeColl);
    $('#total-label').textContent = coll ? `Wert · ${coll.name}` : 'Gesamtwert';
    $('#total-value').textContent = fmt(sum(inColl));
    $('#total-sub').textContent = plural(inColl.length, 'Karte', 'Karten');

    // Chips
    const chips = [{ id: 'all', name: 'Alle', icon: '' }].concat(st.collections);
    $('#chips').innerHTML = chips.map((c) => {
      const n = c.id === 'all' ? st.cards.length : st.cards.filter((x) => x.collectionId === c.id).length;
      return `<button class="chip ${c.id === activeColl ? 'on' : ''}" data-id="${esc(c.id)}">${c.icon ? c.icon + ' ' : ''}${esc(c.name)} · ${n}</button>`;
    }).join('');

    let list = inColl;
    const f = filterText.trim().toLowerCase();
    if (f) list = list.filter((c) => (c.name + ' ' + c.setName + ' ' + c.number + ' ' + c.rarity).toLowerCase().includes(f));
    list = list.slice();
    if (sortMode === 'value') list.sort((a, b) => (priceOf(b) || 0) - (priceOf(a) || 0));
    else if (sortMode === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'de'));
    else list.sort((a, b) => b.addedAt - a.addedAt);

    $('#grid-title').textContent = f ? `${plural(list.length, 'Treffer', 'Treffer')}` : sortMode === 'new' ? 'Zuletzt hinzugefügt' : sortMode === 'value' ? 'Wertvollste Karten' : 'Alphabetisch';
    $('#grid').innerHTML = list.map((c) => `<button class="tile" data-uid="${esc(c.uid)}">${tileHTML(c)}</button>`).join('');
    $('#empty').hidden = st.cards.length > 0;
  }

  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    activeColl = b.dataset.id; renderHome();
  });
  $('#filter').addEventListener('input', (e) => { filterText = e.target.value; renderHome(); });
  $('#sort').addEventListener('change', (e) => { sortMode = e.target.value; renderHome(); });
  $('#grid').addEventListener('click', (e) => {
    const t = e.target.closest('.tile'); if (t) openCard(t.dataset.uid);
  });

  /* ---------------- Karte im Detail ---------------- */
  function openCard(uid) {
    const c = S.state.cards.find((x) => x.uid === uid); if (!c) return;
    const opts = S.state.collections.map((k) => `<option value="${esc(k.id)}" ${k.id === c.collectionId ? 'selected' : ''}>${k.icon} ${esc(k.name)}</option>`).join('');
    $('#card-detail').innerHTML = `
      <div class="hero">
        <img src="${esc(c.imgLarge || c.img)}" alt="${esc(c.name)}" onerror="${IMG_FALLBACK}">
        <div>
          <h3>${esc(c.name)}</h3>
          <div class="sub">${esc(c.setName)}</div>
          <div class="big">${priceLabel(c)}</div>
          ${c.finishes && c.finishes.length > 1 ? `<div class="finish-title">Ausführung – glänzende Versionen sind oft mehr wert:</div>${finishPickerHTML(c)}` : ''}
          <dl>
            <dt>Nummer</dt><dd>${esc(c.number)}${c.setTotal ? '/' + esc(c.setTotal) : ''}</dd>
            ${c.finishLabel ? `<dt>Ausführung</dt><dd>${esc(c.finishLabel)}</dd>` : ''}
            ${c.rarity ? `<dt>Seltenheit</dt><dd>${esc(c.rarity)}</dd>` : ''}
            <dt>Cardmarket</dt><dd>${c.eurApprox ? 'kein Preis (≈ ' + fmt(c.eur, 'EUR') + ' umgerechnet)' : c.eur == null ? 'kein Preis in der Datenbank' : fmt(c.eur, 'EUR')}</dd>
            ${c.eurInfo ? `<dt></dt><dd class="sub">ab ${fmt(c.eurInfo.low, 'EUR')} · Trend ${fmt(c.eurInfo.trend, 'EUR')}<br>Ø 7 Tage ${fmt(c.eurInfo.avg7, 'EUR')} · Ø 30 Tage ${fmt(c.eurInfo.avg30, 'EUR')}</dd>` : ''}
            <dt>TCGplayer</dt><dd>${c.usdApprox ? 'kein Preis (≈ ' + fmt(c.usd, 'USD') + ' umgerechnet)' : c.usd == null ? 'kein Preis in der Datenbank' : fmt(c.usd, 'USD')}</dd>
            <dt>Hinzugefügt</dt><dd>${new Date(c.addedAt).toLocaleDateString('de-DE')}</dd>
          </dl>
          <div class="links">
            ${c.cmUrl ? `<a href="${esc(c.cmUrl)}" target="_blank" rel="noopener">Cardmarket ↗</a>` : ''}
            ${c.tcgUrl ? `<a href="${esc(c.tcgUrl)}" target="_blank" rel="noopener">TCGplayer ↗</a>` : ''}
          </div>
        </div>
      </div>
      <div class="actions">
        <select id="card-move" aria-label="Sammlung">${opts}</select>
        <button class="del" id="card-del">Löschen</button>
      </div>`;
    const fp = $('#card-detail .finish-pick');
    if (fp) fp.onclick = (e) => {
      const b = e.target.closest('[data-finish]'); if (!b) return;
      const t = window.CardAPI.applyFinish({ ...c }, b.dataset.finish);
      S.updateCard(uid, { finish: t.finish, finishLabel: t.finishLabel, eur: t.eur, usd: t.usd, eurInfo: t.eurInfo, eurApprox: t.eurApprox, usdApprox: t.usdApprox });
      renderHome(); openCard(uid);
    };
    // ältere gespeicherte Karten: Ausführungen nachladen
    if (!c.finishes && window.CardAPI) {
      window.CardAPI.card(c.lang || 'de', c.cardId).then((d) => {
        if (!d || !d.finishes || d.finishes.length < 2) return;
        S.updateCard(uid, { finishes: d.finishes });
        if (!$('#sheet-card').hidden) openCard(uid);
      }).catch(() => {});
    }
    $('#card-move').onchange = (e) => { S.updateCard(uid, { collectionId: e.target.value }); toast('Verschoben'); };
    $('#card-del').onclick = () => { S.removeCard(uid); closeSheet('sheet-card'); toast('Karte gelöscht'); };
    openSheet('sheet-card');
  }

  /* ---------------- Sammlungen ---------------- */
  function collRow(k, mode) {
    const cards = S.state.cards.filter((c) => c.collectionId === k.id);
    return `<li data-id="${esc(k.id)}">
      <span class="coll-icon">${k.icon}</span>
      <span class="coll-text"><strong>${esc(k.name)}</strong><small>${plural(cards.length, 'Karte', 'Karten')}</small></span>
      ${mode === 'save' ? '<span class="coll-plus">+</span>'
        : `<span class="coll-val">${fmt(sum(cards))}</span><button class="coll-del" data-del="${esc(k.id)}" aria-label="Sammlung löschen">✕</button>`}
    </li>`;
  }
  function renderCollections() {
    $('#coll-list').innerHTML = S.state.collections.map((k) => collRow(k, 'manage')).join('');
    $('#save-list').innerHTML = S.state.collections.map((k) => collRow(k, 'save')).join('');
  }
  $('#dock-collections').addEventListener('click', () => { renderCollections(); openSheet('sheet-collections'); });
  $('#coll-list').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      const k = S.collection(del.dataset.del);
      const n = S.state.cards.filter((c) => c.collectionId === k.id).length;
      if (S.state.collections.length <= 1) return toast('Mindestens eine Sammlung muss bleiben');
      if (!confirm(`„${k.name}" löschen?${n ? ` Die ${plural(n, 'Karte', 'Karten')} darin werden ebenfalls gelöscht.` : ''}`)) return;
      S.removeCollection(k.id);
      if (activeColl === k.id) activeColl = 'all';
      renderCollections();
      return;
    }
    const li = e.target.closest('li'); if (!li) return;
    activeColl = li.dataset.id; renderHome(); closeSheet('sheet-collections');
  });
  function bindNewColl(formSel, inputSel) {
    $(formSel).addEventListener('submit', (e) => {
      e.preventDefault();
      const v = $(inputSel).value.trim(); if (!v) return;
      S.addCollection(v); $(inputSel).value = ''; renderCollections();
    });
  }
  bindNewColl('#new-coll-form', '#new-coll-name');
  bindNewColl('#new-coll-form2', '#new-coll-name2');

  /* ---------------- Ausstehende (gescannte) Karten ---------------- */
  const pending = [];
  function addPending(card, { animate = true } = {}) {
    const p = { ...card, tmp: S.uid() };
    pending.push(p);
    renderTray(p.tmp);
    renderPendingUI();
    if (animate && !$('#scanner').hidden) popPrice(card);
    if (navigator.vibrate) navigator.vibrate(30);
    return p;
  }
  function removePending(tmp) {
    const i = pending.findIndex((p) => p.tmp === tmp);
    if (i >= 0) pending.splice(i, 1);
    renderTray(); renderPendingUI();
  }
  function renderTray(newTmp) {
    $('#tray').innerHTML = pending.map((p) => `<div class="tray-item" data-tmp="${p.tmp}" style="${p.tmp === newTmp ? '' : 'animation:none'}">
      <img src="${esc(p.img)}" alt="${esc(p.name)}" onerror="${IMG_FALLBACK}"><button class="x" aria-label="Entfernen">×</button></div>`).join('');
    const tr = $('#tray'); tr.scrollLeft = tr.scrollWidth;
  }
  $('#tray').addEventListener('click', (e) => {
    const it = e.target.closest('.tray-item'); if (it) removePending(it.dataset.tmp);
  });
  function renderPendingUI() {
    const n = pending.length;
    $('#scan-total').textContent = fmt(sum(pending));
    const rb = $('#review-btn');
    rb.disabled = !n;
    rb.textContent = n ? `${plural(n, 'Karte', 'Karten')} prüfen` : 'Prüfen';
    $('#search-foot').hidden = !n;
    $('#search-review').textContent = `${plural(n, 'Karte', 'Karten')} prüfen`;
    $('#search-picked').textContent = n ? fmt(sum(pending)) : '';
  }
  function popPrice(card) {
    const pop = $('#pop');
    const v = priceOf(card);
    pop.innerHTML = `${v != null ? '+' + fmt(v) : '+ –'}<small>${esc(card.name)}</small>`;
    pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
    const tot = $('.scan-total');
    tot.classList.remove('bump'); void tot.offsetWidth; tot.classList.add('bump');
    const fr = $('#frame');
    fr.classList.add('hit'); setTimeout(() => fr.classList.remove('hit'), 700);
  }

  /* ---------------- Prüfen ---------------- */
  function renderReview() {
    const n = pending.length;
    $('#review-title').textContent = `${plural(n, 'Karte', 'Karten')} prüfen`;
    $('#review-sum').textContent = fmt(sum(pending));
    $('#review-grid').innerHTML = n
      ? pending.map((p) => `<button class="tile" data-tmp="${p.tmp}">${tileHTML(p)}</button>`).join('')
      : '<div class="note">Keine Karten mehr. Scanne weiter oder suche manuell.</div>';
    const unsure = pending.filter((p) => p._unsure).length;
    $('#review-hint').textContent = unsure
      ? `${plural(unsure, 'Karte', 'Karten')} mit „?" bitte prüfen – das Bild passt nicht sicher. Antippen, um die Version zu ändern oder sie zu entfernen.`
      : 'Tippe eine Karte an, um Version oder Ausführung (z. B. ✨ Reverse Holo) zu ändern oder sie zu entfernen.';
    $('#review-save').disabled = !n;
    $('#review-save').textContent = n ? `${plural(n, 'Karte', 'Karten')} speichern` : 'Karten speichern';
  }
  function openReview() { pauseScan(); renderReview(); openSheet('sheet-review'); }
  $('#review-btn').addEventListener('click', openReview);
  $('#search-review').addEventListener('click', () => { closeSheet('sheet-search'); openReview(); });

  /* ---------- Version wählen: alle Drucke & Varianten, Details werden beim Scrollen nachgeladen ---------- */
  let versionTarget = null, vList = [], vLang = 'de', vObserver = null;
  const vDetails = new Map();
  const numOf = (x) => parseInt(String(x).replace(/\D/g, ''), 10);

  $('#review-grid').addEventListener('click', async (e) => {
    const t = e.target.closest('.tile'); if (!t) return;
    const p = pending.find((x) => x.tmp === t.dataset.tmp); if (!p) return;
    versionTarget = p;
    vLang = p.lang || 'de';
    $('#version-title').textContent = window.CardAPI.baseName(p.name);
    renderFinishRow();
    $('#version-filter').value = '';
    const grid = $('#version-grid');
    grid.innerHTML = '<div class="spinner"></div>';
    openSheet('sheet-version');
    try {
      let list = await window.CardAPI.variants(p.name, vLang);
      if (versionTarget !== p) return;
      // Varianten aus der Erkennung (z. B. andere Sprache) ergänzen, falls sie fehlen
      (p._options || []).forEach((o) => {
        vDetails.set(o.cardId, o);
        if (!list.some((r) => r.id === o.cardId)) list.push({ id: o.cardId, localId: o.number, name: o.name, image: '', _img: o.img });
      });
      // beste Bildtreffer des Scans zuerst
      if (p._rank) list = list.slice().sort((a, b) => (p._rank[b.id] ?? -2) - (p._rank[a.id] ?? -2));
      vList = list;
      renderVersions();
    } catch {
      grid.innerHTML = '<div class="note">Versionen konnten nicht geladen werden – bist du online?</div>';
    }
  });

  function renderFinishRow() {
    const p = versionTarget;
    const el = $('#finish-row');
    if (!p || !p.finishes || p.finishes.length < 2) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<div class="finish-title">Ausführung von ${esc(p.name)} Nr. ${esc(p.number)} – glänzend (Reverse Holo) ist oft mehr wert:</div>${finishPickerHTML(p)}`;
  }
  $('#finish-row').addEventListener('click', (e) => {
    const b = e.target.closest('[data-finish]'); if (!b || !versionTarget) return;
    window.CardAPI.applyFinish(versionTarget, b.dataset.finish);
    renderFinishRow(); renderReview(); renderTray(); renderPendingUI();
    toast(`${versionTarget.finishLabel}: ${fmt(priceOf(versionTarget))}`);
  });

  function versionMatches(r, f) {
    if (!f) return true;
    if (/^\d+$/.test(f)) return numOf(r.localId) === parseInt(f, 10);
    const d = vDetails.get(r.id);
    const hay = (r.name + ' ' + r.localId + ' ' + (d ? d.setName + ' ' + d.rarity : '')).toLowerCase();
    return f.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }
  function versionTile(r) {
    const d = vDetails.get(r.id);
    const img = r.image ? r.image + '/low.webp' : ((d && d.img) || r._img || window.CardAPI.imgOf(r));
    const ph = `<span class="noimg">${esc(r.name)}<br>Nr. ${esc(r.localId)}<br><small>kein Bild</small></span>`;
    return `<button class="tile ${versionTarget && r.id === versionTarget.cardId ? 'picked' : ''}" data-id="${esc(r.id)}">
      <div class="img">${ph}${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="${IMG_FALLBACK}">` : ''}</div>
      <div class="name">${esc(r.name)}</div>
      <div class="meta">${d ? esc(d.setName) : '&nbsp;'}</div>
      <div class="meta num">Nr. ${esc(r.localId)}${d && d.setTotal ? '/' + esc(d.setTotal) : ''}</div>
      <div class="price">${d ? priceLabel(d) : '…'}</div></button>`;
  }
  function renderVersions() {
    const f = $('#version-filter').value.trim();
    const items = vList.filter((r) => versionMatches(r, f));
    const grid = $('#version-grid');
    $('#version-hint').textContent = f
      ? `${items.length} von ${vList.length} Versionen`
      : `${vList.length} Versionen · Tipp: Nummer unten links auf der Karte eingeben (z. B. 58)`;
    grid.innerHTML = items.length ? items.map(versionTile).join('')
      : `<div class="note">${f ? 'Keine Version passt zu „' + esc(f) + '".' : 'Keine Versionen gefunden.'}<br>Oder über die Suche: Name + Nummer, z. B. „${esc(window.CardAPI.baseName(versionTarget ? versionTarget.name : ''))} 58".</div>`;
    if (vObserver) vObserver.disconnect();
    vObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        vObserver.unobserve(en.target);
        const id = en.target.dataset.id;
        if (vDetails.has(id)) return;
        const rr = vList.find((r) => r.id === id);
        window.CardAPI.card((rr && rr.lang) || vLang, id).then((d) => {
          if (!d) return;
          vDetails.set(id, d);
          const el = grid.querySelector(`.tile[data-id="${CSS.escape(id)}"]`);
          if (el) el.outerHTML = versionTile(vList.find((r) => r.id === id));
        }).catch(() => {});
      });
    }, { root: grid, rootMargin: '300px' });
    grid.querySelectorAll('.tile').forEach((el) => { if (!vDetails.has(el.dataset.id)) vObserver.observe(el); });
  }
  $('#version-filter').addEventListener('input', renderVersions);
  $('#version-form').addEventListener('submit', (e) => { e.preventDefault(); $('#version-filter').blur(); });

  $('#version-grid').addEventListener('click', async (e) => {
    const t = e.target.closest('.tile'); if (!t || !versionTarget) return;
    const id = t.dataset.id;
    let d = vDetails.get(id);
    if (!d) {
      t.style.opacity = '.5';
      const rr = vList.find((r) => r.id === id);
      d = await window.CardAPI.card((rr && rr.lang) || vLang, id).catch(() => null);
      t.style.opacity = '';
      if (!d) return toast('Karte konnte nicht geladen werden');
    }
    Object.assign(versionTarget, d, { _unsure: false });
    closeSheet('sheet-version'); renderReview(); renderTray(); renderPendingUI();
  });
  $('#version-remove').addEventListener('click', () => {
    if (!versionTarget) return;
    removePending(versionTarget.tmp);
    closeSheet('sheet-version'); renderReview();
  });

  /* ---------------- Speichern ---------------- */
  $('#review-save').addEventListener('click', () => {
    $('#save-count').textContent = `${plural(pending.length, 'Karte', 'Karten')} · ${fmt(sum(pending))}`;
    renderCollections(); openSheet('sheet-save');
  });
  $('#save-list').addEventListener('click', (e) => {
    const li = e.target.closest('li'); if (!li) return;
    const k = S.collection(li.dataset.id);
    const n = pending.length;
    S.addCards(pending.map(({ tmp, _options, _unsure, _rank, ...c }) => c), k.id);
    pending.length = 0;
    renderTray(); renderPendingUI();
    while (stack.length) closeSheetSilently(stack[stack.length - 1]);
    closeScanner();
    activeColl = k.id; sortMode = 'new'; $('#sort').value = 'new';
    renderHome();
    toast(`${plural(n, 'Karte', 'Karten')} in „${k.name}" gespeichert`);
  });
  function closeSheetSilently(id) {
    stack.splice(stack.indexOf(id), 1);
    document.getElementById(id).hidden = true;
    syncBackdrop();
  }

  /* ---------------- Manuelle Suche ---------------- */
  let searchSeq = 0;
  function openSearch(prefill = '') {
    pauseScan();
    $('#search-input').value = prefill;
    $('#search-grid').innerHTML = '';
    renderPendingUI();
    openSheet('sheet-search');
    setTimeout(() => $('#search-input').focus(), 250);
    if (prefill) runSearch(prefill);
  }
  async function runSearch(q) {
    q = q.trim(); if (!q) return;
    const seq = ++searchSeq;
    const grid = $('#search-grid');
    grid.innerHTML = '<div class="spinner"></div>';
    try {
      const res = await window.CardAPI.search(q);
      if (seq !== searchSeq) return;
      grid._list = res;
      grid.innerHTML = res.length
        ? res.map((c, i) => `<button class="tile" data-i="${i}">${tileHTML(c)}</button>`).join('')
        : '<div class="note">Nichts gefunden. Prüfe die Schreibweise – deutsche und englische Namen gehen beide.</div>';
    } catch (err) {
      if (seq === searchSeq) grid.innerHTML = `<div class="note">Suche fehlgeschlagen – bist du online?<br><small>${esc(err.message)}</small></div>`;
    }
  }
  $('#search-form').addEventListener('submit', (e) => { e.preventDefault(); $('#search-input').blur(); runSearch($('#search-input').value); });
  $('#search-grid').addEventListener('click', (e) => {
    const t = e.target.closest('.tile'); if (!t) return;
    const c = $('#search-grid')._list[+t.dataset.i];
    addPending(c, { animate: false });
    t.classList.add('picked');
    const count = pending.filter((p) => p.cardId === c.cardId).length;
    let b = t.querySelector('.badge');
    if (!b) { b = document.createElement('span'); b.className = 'badge'; t.querySelector('.img').appendChild(b); }
    b.textContent = '×' + count;
    toast(`${c.name} hinzugefügt · ${fmt(priceOf(c))}`, 1400);
  });
  $('#dock-search').addEventListener('click', () => openSearch());
  $('#scan-manual').addEventListener('click', () => openSearch(lastOcr ? lastOcr.replace(/[^A-Za-zÀ-ÿ' .-]/g, ' ').replace(/\s+/g, ' ').trim() : ''));

  /* ---------------- Scanner ---------------- */
  const Cam = window.Scanner.Camera;
  let scanning = false, paused = false, busy = false, mode = 'single', ocrReady = false;
  let lastId = null, sawChange = true, lastOcr = '', loopT = null;

  function status(t) { $('#scan-status').textContent = t; }

  async function openScanner() {
    $('#scanner').hidden = false;
    document.body.style.overflow = 'hidden';
    scanning = true; paused = false;
    renderPendingUI();
    status('Kamera wird gestartet …');
    try {
      await Cam.start($('#video'));
    } catch (err) {
      status(err.name === 'NotAllowedError' ? 'Kein Kamerazugriff erlaubt – du kannst Karten manuell suchen oder im Binder-Modus Fotos wählen.' : 'Kamera nicht verfügbar: ' + err.message);
      window.Scanner.init().then(() => { ocrReady = true; }).catch(() => {});
      return;
    }
    if (!scanning) { Cam.stop(); return; }
    $('#scan-torch').hidden = !Cam.hasTorch();
    $('#torch-spacer').hidden = Cam.hasTorch();
    status('Texterkennung wird geladen …');
    try {
      await window.Scanner.init((m) => {
        if (m.progress != null && /load|initializ/i.test(m.status)) status(`Texterkennung wird geladen … ${Math.round(m.progress * 100)} %`);
      });
    } catch (err) {
      status('Texterkennung nicht verfügbar – bitte manuell suchen.');
      return;
    }
    ocrReady = true;
    $('#frame').classList.add('live');
    hintIdle();
    loop();
  }
  function hintIdle() {
    status(mode === 'single' ? 'Halte eine Karte in den Rahmen' : 'Auslöser drücken und die ganze Binderseite (3×3) fotografieren – oder ein Foto wählen');
  }
  function closeScanner() {
    scanning = false;
    clearTimeout(loopT);
    $('#frame').classList.remove('live');
    Cam.stop();
    $('#scanner').hidden = true;
    document.body.style.overflow = '';
    $('#scan-torch').classList.remove('on');
  }
  function pauseScan() { paused = true; }
  function resumeScan() {
    if (!scanning || stack.length) return;
    paused = false;
  }

  function loop() {
    clearTimeout(loopT);
    if (!scanning) return;
    loopT = setTimeout(async () => {
      if (scanning && !paused && !busy && mode === 'single') await scanOnce(false);
      loop();
    }, 450);
  }

  /** Binderseite aus einem (Kamera-)Foto lesen. */
  async function scanBinder(page) {
    if (busy) return;
    const frame = $('#frame');
    busy = true;
    frame.classList.add('busy');
    try {
      status('Binderseite wird gelesen …');
      const reads = await window.Scanner.readPage(page, (t) => status('Binderseite: ' + t));
      const results = [];
      for (let i = 0; i < reads.length; i++) {
        status(`${reads.length} Karten gefunden · Abgleich ${i + 1}/${reads.length} …`);
        const r = reads[i];
        const hit = await identifyChecked(r).catch(() => null);
        const cell = reads.cells ? reads.cells[r.cell] : null;
        const v = cell ? await verifyByImage(cell, r, hit, true).catch((e) => { console.warn(e); return hit; }) : hit;
        if (v && v.best) results.push({ ...v.best, _options: v.options, _unsure: !!v.unsure, _rank: v.rank, _score: v.score });
      }
      // dieselbe Karte doppelt? Unsichere Doppel weglassen (meist ein Lesefehler im Nachbarfeld)
      const keep = results.filter((c) => !(c._unsure && results.some((o) => o !== c && o.cardId === c.cardId && !o._unsure)));
      keep.forEach((c) => { delete c._score; addPending(c); });
      const found = keep.length;
      const filled = reads.length;
      status(found
        ? `${plural(found, 'Karte', 'Karten')} erkannt${filled > found ? ` · ${filled - found} nicht gefunden` : ''} · fehlt eine? Einzeln scannen`
        : 'Keine Karte erkannt – Seite formatfüllend, scharf und ohne Spiegelung fotografieren');
    } catch (err) {
      console.warn(err);
      status('Fehler: ' + err.message);
    } finally {
      busy = false;
      frame.classList.remove('busy');
    }
  }

  /** Foto-Datei → Canvas (lange Seite max. 4000 px, Ausrichtung wie im Foto). */
  function loadPhoto(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 4000 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Foto konnte nicht geöffnet werden')); };
      img.src = url;
    });
  }
  $('#binder-photo').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    paused = true;
    try { await scanBinder(await loadPhoto(f)); }
    catch (err) { status('Fehler: ' + err.message); }
    paused = false;
  });

  /**
   * Karte nachschlagen; passen die gelesenen KP nicht, die anderen gelesenen Namen probieren
   * (z. B. wenn doch der Name der Vorentwicklung erwischt wurde).
   */
  async function identifyChecked(r) {
    const hit = await window.CardAPI.identify(r);
    if (!r.hp || !r.alts || !r.alts.length || (hit && hit.best && (!hit.best.hp || hit.best.hp === r.hp))) return hit;
    for (const a of r.alts) {
      const h2 = await window.CardAPI.identify({ ...r, name: a.name, lang: a.lang }).catch(() => null);
      if (h2 && h2.best && h2.best.hp === r.hp) return h2;
    }
    return hit;
  }

  /**
   * Zweite Absicherung: vergleicht das Foto mit den Kartenbildern aller in Frage kommenden Drucke
   * (erkannter Name, ähnliche/abgeschnittene Namen, Vorentwicklung …) und nimmt den besten Bildtreffer.
   * Rückgabe wie identify() plus { unsure, score, rank }.
   */
  const MATCH_OK = 0.38;
  async function verifyByImage(photo, r, hit, loose) {
    const IM = window.ImageMatch;
    if (!IM || !IM.usable || !photo) return hit;
    const names = [];
    const addName = (n, lang) => {
      if (!n) return;
      const b = window.CardAPI.baseName(n);
      if (!names.some((x) => x.base.toLowerCase() === b.toLowerCase())) names.push({ name: n, base: b, lang: lang || r.lang || 'de' });
    };
    addName(r.name, r.lang);
    if (hit && hit.best) addName(hit.best.name, hit.best.lang);
    (r.alts || []).forEach((a) => addName(a.name, a.lang));
    const cands = [];
    for (const [i, n] of names.slice(0, 5).entries()) {
      const cs = await window.CardAPI.candidates({ name: n.name, lang: n.lang, number: r.number, hp: r.hp, max: i === 0 ? 36 : 16 }).catch(() => []);
      cs.forEach((c) => { if (!cands.some((x) => x.id === c.id)) cands.push(c); });
    }
    if (hit && hit.options) hit.options.forEach((o) => {
      if (!cands.some((x) => x.id === o.cardId)) cands.push({ id: o.cardId, lang: o.lang, name: o.name, localId: o.number, img: o.img, full: o });
    });
    // fehlende Bilder (deutsche Datenbank hat nicht immer eins) über die Kartendetails holen
    const noImg = cands.filter((c) => !c.img).slice(0, 12);
    await Promise.all(noImg.map(async (c) => {
      const d = await window.CardAPI.card(c.lang, c.id).catch(() => null);
      if (d) { c.full = d; c.img = d.img; }
    }));
    if (!cands.length) return hit;
    const ranked = await IM.rank(photo, cands, { loose });
    // gelesene Sammlernummer als kleiner Bonus
    ranked.forEach((x) => { if (x.score != null && r.number && numOf(x.cand.localId) === parseInt(r.number, 10)) x.score += 0.04; });
    ranked.sort((a, b) => (b.score ?? -2) - (a.score ?? -2));
    let top = ranked[0];
    // gelesene Sammlernummer zählt: ohne Vergleichsbild oder bei knappem Bildergebnis gewinnt die Karte mit dieser Nummer
    let byNumber = false;
    if (r.number && top && !top.cand.numberMatch) {
      const n = ranked.find((x) => x.cand.numberMatch);
      if (n && (n.score == null || top.score == null || top.score - n.score < (r.promo ? 0.3 : 0.12))) { top = n; byNumber = true; }
    } else if (r.number && top && top.cand.numberMatch) byNumber = true;
    const rank = {};
    ranked.forEach((x) => { if (x.score != null) rank[x.cand.id] = +x.score.toFixed(3); });
    (window.__ksDebug = window.__ksDebug || []).push({ read: r.name, alts: (r.alts || []).map((a) => a.name), n: r.number, hp: r.hp,
      text: hit && hit.best ? hit.best.cardId : null, top: ranked.slice(0, 4).map((x) => x.cand.id + ':' + (x.score == null ? '-' : x.score.toFixed(3))) });
    if (!top) return hit;
    const numberSure = byNumber && (r.promo || r.total);
    if (!numberSure) {
      if (top.score == null) return hit;
      if (top.score < MATCH_OK) return hit ? { ...hit, unsure: true, score: top.score, rank } : null;
    }
    if (hit && hit.best && hit.best.cardId === top.cand.id) return { ...hit, score: top.score, rank };
    const best = top.cand.full || await window.CardAPI.card(top.cand.lang, top.cand.id).catch(() => null);
    if (!best) return hit;
    const options = [best].concat((hit && hit.options || []).filter((o) => o.cardId !== best.cardId));
    return { best, options, score: top.score, rank };
  }

  async function scanOnce(manual) {
    if (busy) return;
    const frame = $('#frame');
    const shot = Cam.grab(frame, 1400);
    if (!shot) return;
    busy = true;
    frame.classList.add('busy');
    try {
      {
        const r = await window.Scanner.readCard(shot);
        if (r.blank) { sawChange = true; if (!manual) hintIdle(); }
        if (r.ocrLine) lastOcr = r.ocrLine;
        if (!r.blank && r.name && (r.exact || (r.number && r.total && r.name.length >= 5))) {
          status(`Suche „${String(r.ocrLine).split('\n')[0].trim().slice(0, 28)}" …`);
          let hit = await identifyChecked(r).catch(() => null);
          status('Bildabgleich …');
          hit = await verifyByImage(shot, r, hit, false).catch((e) => { console.warn(e); return hit; });
          if (hit && hit.best) {
            const isSame = hit.best.cardId === lastId;
            if (manual || !isSame || sawChange) {
              addPending({ ...hit.best, _options: hit.options, _unsure: !!hit.unsure, _rank: hit.rank });
              lastId = hit.best.cardId; sawChange = false;
              status(`${hit.best.name} erkannt · nächste Karte!`);
            } else {
              status(`${hit.best.name} ist schon drin · nächste Karte (oder Auslöser für ein weiteres Exemplar)`);
            }
          } else if (manual) status('Karte nicht gefunden – manuell suchen?');
        } else if (manual) {
          status('Nicht erkannt – Karte gerade halten, Name gut lesbar?');
        }
      }
    } catch (err) {
      console.warn(err);
      status('Fehler: ' + err.message);
    } finally {
      busy = false;
      frame.classList.remove('busy');
    }
  }

  $('#dock-scan').addEventListener('click', openScanner);
  $('#scan-close').addEventListener('click', closeScanner);
  $('#shutter').addEventListener('click', async () => {
    if (!scanning || !window.Scanner) return;
    if (!ocrReady) return toast('Texterkennung lädt noch – einen Moment');
    if (mode === 'binder') {
      // Binder: echtes Foto mit der Kamera-App (viel schärfer als das Live-Bild) oder aus der Mediathek
      if (busy) return toast('Moment – wird noch gelesen');
      return $('#binder-photo').click();
    }
    if (!Cam.stream) return;
    const wait = () => new Promise((r) => setTimeout(r, 80));
    while (busy) await wait();
    scanOnce(true);
  });
  $('#mode').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    mode = b.dataset.mode;
    $('#mode').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    $('#frame').classList.toggle('binder', mode === 'binder');
    if (!busy && ocrReady) hintIdle();
  });
  $('#scan-torch').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    const on = !b.classList.contains('on');
    try { await Cam.torch(on); b.classList.toggle('on', on); } catch { toast('Licht nicht verfügbar'); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && scanning) { Cam.stop(); }
    else if (!document.hidden && scanning && !Cam.stream) { Cam.start($('#video')).catch(() => {}); }
  });

  /* ---------------- Einstellungen ---------------- */
  function renderSettings() {
    $('#currency').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.cur === S.state.currency));
  }
  $('#btn-settings').addEventListener('click', () => { renderSettings(); openSheet('sheet-settings'); });
  $('#currency').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.setCurrency(b.dataset.cur); renderSettings(); renderPendingUI();
  });
  $('#btn-refresh').addEventListener('click', async (e) => {
    const seen = new Set();
    const ids = S.state.cards.filter((c) => !seen.has(c.cardId) && seen.add(c.cardId)).map((c) => ({ cardId: c.cardId, lang: c.lang || 'en' }));
    if (!ids.length) return toast('Noch keine Karten');
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Aktualisiere …';
    try { S.updatePrices(await window.CardAPI.prices(ids)); toast('Preise aktualisiert'); }
    catch { toast('Aktualisierung fehlgeschlagen'); }
    b.disabled = false; b.textContent = 'Preise aktualisieren';
  });
  $('#btn-export').addEventListener('click', () => {
    const blob = new Blob([S.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kartenschatz-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#file-import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { S.importJSON(await f.text()); activeColl = 'all'; toast('Sammlung importiert'); }
    catch (err) { toast('Import fehlgeschlagen: ' + err.message); }
    e.target.value = '';
  });
  $('#btn-wipe').addEventListener('click', () => {
    if (!confirm('Wirklich alle Karten und Sammlungen löschen?')) return;
    S.wipe(); activeColl = 'all'; closeSheet('sheet-settings'); toast('Alles gelöscht');
  });

  /* ---------------- Start ---------------- */
  S.onChange(() => { renderHome(); });
  renderHome();
  renderPendingUI();
  // Namensliste schon im Hintergrund holen
  setTimeout(() => window.Scanner.loadSpecies(), 1500);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
