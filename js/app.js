import { Engine } from './engine.js';
import { Board } from './board.js';
import {
  CLASSES, CLASS_ORDER, parseGame, evaluateGame, classifyGame, loadOpenings, formatEval, explain,
} from './review.js';
import { Chess } from '../vendor/chess.js';

const $ = (id) => document.getElementById(id);

// ---------- engine ----------
let engine = null;
function getEngine() {
  if (!engine) {
    engine = new Engine();
    engine.ready.then(() => {
      $('engineStatus').textContent = 'Stockfish 18 bereit';
      $('engineStatus').classList.add('ok');
    });
  }
  return engine;
}
getEngine();
loadOpenings();

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach((t) =>
  t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
    document.querySelectorAll('.tabpane').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== t.dataset.tab));
  }),
);

function show(view) {
  $('home').classList.toggle('hidden', view !== 'home');
  $('review').classList.toggle('hidden', view !== 'review');
  window.scrollTo(0, 0);
}

function setMsg(text, err = false) {
  $('homeMsg').textContent = text;
  $('homeMsg').classList.toggle('err', err);
}

// ---------- chess.com API ----------
const api = {
  user: null,
  archives: [],
  archiveIdx: -1,
  games: [],
};

const TC_ICON = { bullet: '⁍', blitz: '⚡', rapid: '⏱', daily: '☀', classical: '♔' };

async function fetchJson(url) {
  const r = await fetch(url);
  if (r.status === 404) throw new Error('notfound');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

$('userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const user = $('username').value.trim().toLowerCase();
  if (!user) return;
  try { localStorage.setItem('jelly.user', user); } catch {}
  api.user = user;
  api.games = [];
  $('games').replaceChildren();
  $('gamesWrap').classList.add('hidden');
  setMsg('Lade Partien …');
  try {
    const data = await fetchJson(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`);
    api.archives = data.archives || [];
    api.archiveIdx = api.archives.length - 1;
    if (!api.archives.length) return setMsg('Keine Partien für diesen Benutzer gefunden.', true);
    await loadMore(true);
  } catch (err) {
    setMsg(err.message === 'notfound' ? `Benutzer „${user}“ wurde auf chess.com nicht gefunden.` : 'Fehler beim Laden der Partien: ' + err.message, true);
  }
});

async function loadMore(first = false) {
  const btn = $('moreGames');
  btn.disabled = true;
  let added = 0;
  // Load archives until we have some games (empty months are skipped).
  while (api.archiveIdx >= 0 && (added < 10 || !first)) {
    const url = api.archives[api.archiveIdx--];
    const data = await fetchJson(url);
    const games = (data.games || []).filter((g) => g.rules === 'chess' && g.pgn).reverse();
    api.games.push(...games);
    added += games.length;
    if (!first) break;
  }
  setMsg(api.games.length ? '' : 'Keine Standard-Schachpartien gefunden.');
  renderGames();
  $('gamesWrap').classList.remove('hidden');
  btn.disabled = false;
  btn.classList.toggle('hidden', api.archiveIdx < 0);
}

$('moreGames').addEventListener('click', () => loadMore(false).catch((e) => setMsg('Fehler: ' + e.message, true)));
$('filterClass').addEventListener('change', renderGames);

function resultFor(g, color) {
  const r = g[color].result;
  if (r === 'win') return 'win';
  if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r)) return 'draw';
  return 'loss';
}

function renderGames() {
  const filter = $('filterClass').value;
  const list = api.games.filter((g) => !filter || g.time_class === filter);
  $('gamesTitle').textContent = `Partien von ${api.user} (${list.length})`;
  const frag = document.createDocumentFragment();
  for (const g of list) {
    const myColor = g.white.username.toLowerCase() === api.user ? 'white' : 'black';
    const res = resultFor(g, myColor);
    const b = document.createElement('button');
    b.className = 'game';
    const d = new Date(g.end_time * 1000);
    const pl = (c) => `<span class="${c === myColor ? 'me' : ''}"><i class="dot ${c[0]}"></i>${esc(g[c].username)} <span style="color:var(--muted);font-weight:400">(${g[c].rating})</span></span>`;
    b.innerHTML = `
      <div class="tc" title="${esc(g.time_class)}">${TC_ICON[g.time_class] || '♟'}</div>
      <div class="players">${pl('white')}${pl('black')}</div>
      <span class="res ${res}">${res === 'win' ? 'Sieg' : res === 'loss' ? 'Niederlage' : 'Remis'}</span>
      <div class="date">${d.toLocaleDateString('de-DE')}<br>${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</div>`;
    b.addEventListener('click', () => startReview(g.pgn, { url: g.url, orientation: myColor[0], players: g }));
    frag.append(b);
  }
  $('games').replaceChildren(frag);
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

$('pgnForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const pgn = $('pgn').value.trim();
  if (!pgn) return;
  startReview(pgn, {});
});

// ---------- review ----------
const board = new Board($('board'));
const R = { game: null, evals: null, review: null, ply: 0, token: 0, meta: {} };

async function startReview(pgn, meta) {
  let game;
  try {
    game = parseGame(pgn);
  } catch (err) {
    setMsg('PGN konnte nicht gelesen werden: ' + err.message, true);
    return;
  }
  if (!game.moves.length) return setMsg('Die Partie enthält keine Züge.', true);

  const token = ++R.token;
  Object.assign(R, { game, evals: null, review: null, ply: 0, meta });
  board.flipped = meta.orientation === 'b';
  const h = game.headers;
  if (meta.orientation === undefined && api.user && (h.Black || '').toLowerCase() === api.user) board.flipped = true;

  $('gameLink').classList.toggle('hidden', !meta.url && !h.Link);
  $('gameLink').href = meta.url || h.Link || '#';
  $('summary').replaceChildren();
  $('progress').classList.remove('hidden');
  setProgress(0, game.fens.length);
  show('review');
  renderMoves();
  go(0);

  const depth = parseInt($('depth').value, 10);
  try {
    const [evals, openings] = await Promise.all([
      evaluateGame(getEngine(), game, depth, (d, t) => token === R.token && setProgress(d, t), () => token !== R.token),
      loadOpenings(),
    ]);
    if (token !== R.token) return;
    R.evals = evals;
    R.review = classifyGame(game, evals, openings);
    $('progress').classList.add('hidden');
    renderSummary();
    renderMoves();
    go(R.ply);
  } catch (err) {
    if (err.message !== 'cancelled') {
      console.error(err);
      $('progress').querySelector('span').textContent = 'Analyse fehlgeschlagen: ' + err.message;
    }
  }
}

function setProgress(done, total) {
  const pct = Math.round((done / total) * 100);
  $('progressFill').style.width = pct + '%';
  $('progressText').textContent = `${pct} % (${done}/${total})`;
}

function playerInfo(color) {
  const h = R.game.headers;
  const name = color === 'w' ? h.White || 'Weiß' : h.Black || 'Schwarz';
  const elo = color === 'w' ? h.WhiteElo : h.BlackElo;
  return { name, elo };
}

function renderPlayers() {
  const topColor = board.flipped ? 'w' : 'b';
  for (const [el, c] of [[$('playerTop'), topColor], [$('playerBottom'), topColor === 'w' ? 'b' : 'w']]) {
    const { name, elo } = playerInfo(c);
    const acc = R.review?.accuracy[c];
    el.innerHTML = `<span class="avatar ${c}">${c === 'w' ? '♔' : '♚'}</span>
      <span>${esc(name)}</span>${elo ? `<span class="rating">(${esc(elo)})</span>` : ''}
      ${acc != null ? `<span class="acc">Genauigkeit ${acc.toFixed(1)}</span>` : ''}`;
  }
}

function icon(cls, extra = '') {
  const c = CLASSES[cls];
  return `<span class="ico ${extra}" style="background:${c.color}" title="${c.label}">${c.sym}</span>`;
}

function renderSummary() {
  const { accuracy, counts, opening } = R.review;
  const w = playerInfo('w'), b = playerInfo('b');
  const rows = CLASS_ORDER.map((k) => {
    const zero = counts.w[k] + counts.b[k] === 0;
    return `<tr class="${zero ? 'zero' : ''}"><td class="n">${counts.w[k]}</td>
      <td class="lbl">${icon(k)} ${CLASSES[k].label}</td><td class="n">${counts.b[k]}</td></tr>`;
  }).join('');
  $('summary').innerHTML = `
    <div class="acc-row">
      <div class="acc-card w"><div class="name">♔ ${esc(w.name)}</div><div class="num">${fmtAcc(accuracy.w)}</div><div class="lbl">Genauigkeit</div></div>
      <div class="acc-card b"><div class="name">♚ ${esc(b.name)}</div><div class="num">${fmtAcc(accuracy.b)}</div><div class="lbl">Genauigkeit</div></div>
    </div>
    ${opening ? `<div class="opening">Eröffnung: <b>${esc(opening.name)}</b> (${esc(opening.eco)})</div>` : ''}
    <table class="counts"><tbody>${rows}</tbody></table>`;
}
const fmtAcc = (a) => (a == null ? '–' : a.toFixed(1));

function renderMoves() {
  const frag = document.createDocumentFragment();
  const mv = R.review ? R.review.moves : R.game.moves;
  for (let i = 0; i < mv.length; i += 2) {
    const n = document.createElement('div');
    n.className = 'num';
    n.textContent = i / 2 + 1 + '.';
    frag.append(n);
    for (const j of [i, i + 1]) {
      const d = document.createElement('div');
      d.className = 'mv';
      if (mv[j]) {
        d.dataset.ply = j + 1;
        d.innerHTML = (mv[j].cls ? icon(mv[j].cls) : '') + `<span>${esc(mv[j].san)}</span>`;
        d.addEventListener('click', () => go(j + 1));
      }
      frag.append(d);
    }
  }
  $('moves').replaceChildren(frag);
}

function go(ply) {
  const total = R.game.moves.length;
  R.ply = Math.max(0, Math.min(total, ply));
  const fen = R.game.fens[R.ply];
  const move = R.ply ? (R.review ? R.review.moves[R.ply - 1] : R.game.moves[R.ply - 1]) : null;

  // check square
  let check = null;
  const c = new Chess(fen);
  if (c.isCheck()) {
    const turn = c.turn();
    for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === turn) check = p.square;
  }

  const arrows = [];
  if (move?.cls && !['best', 'book', 'brilliant', 'great', 'forced'].includes(move.cls) && move.bestUci) {
    arrows.push({ from: move.bestUci.slice(0, 2), to: move.bestUci.slice(2, 4), color: '#81b64c' });
  }
  board.set({ fen, lastMove: move ? { from: move.from, to: move.to } : null, badge: move?.cls, arrows, check });

  // eval bar
  const ev = R.evals?.[R.ply];
  const bar = $('evalbar');
  bar.classList.toggle('flipped', board.flipped);
  if (ev) {
    $('evalFill').style.height = ev.win + '%';
    $('evalText').textContent = formatEval(ev).replace('+', '');
    bar.classList.toggle('black-adv', ev.win < 50);
  } else {
    $('evalFill').style.height = '50%';
    $('evalText').textContent = '';
  }

  // move list highlight
  document.querySelectorAll('.moves .mv.cur').forEach((x) => x.classList.remove('cur'));
  const cur = document.querySelector(`.moves .mv[data-ply="${R.ply}"]`);
  if (cur) {
    cur.classList.add('cur');
    const box = $('moves');
    const top = cur.offsetTop;
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 30) box.scrollTop = top - box.clientHeight / 2;
  }

  renderComment(move, ev);
  renderPlayers();
  renderGraph();
}

function renderComment(move, ev) {
  const el = $('comment');
  if (!move) {
    el.innerHTML = R.review
      ? '<div class="head">Ausgangsstellung</div><div class="line">Nutze ← / → oder klicke auf einen Zug, um die Partie durchzugehen.</div>'
      : '<div class="line">Stockfish analysiert die Partie. Du kannst die Züge schon durchgehen.</div>';
    return;
  }
  if (!move.cls) {
    el.innerHTML = `<div class="head">${esc(move.san)}</div><div class="line">Analyse läuft …</div>`;
    return;
  }
  const evText = ev ? formatEval(ev) : '';
  let html = `<div class="head">${icon(move.cls)} <span>${esc(explain(move))}</span><span class="ev">${evText}</span></div>`;
  const prevEv = R.evals[R.ply - 1];
  if (move.bestLineSan.length && move.cls !== 'book') {
    const moveNo = Math.floor((R.ply - 1) / 2) + 1;
    const line = formatLine(move.bestLineSan, moveNo, move.color);
    html += `<div class="line">Beste Fortsetzung (${formatEval(prevEv)}): <b>${esc(line)}</b></div>`;
  }
  if (ev?.lines?.[0]?.san?.length && move.cls !== 'book') {
    const moveNo = Math.floor(R.ply / 2) + 1;
    html += `<div class="line">Nach ${esc(move.san)}: <b>${esc(formatLine(ev.lines[0].san.slice(0, 6), moveNo, move.color === 'w' ? 'b' : 'w'))}</b></div>`;
  }
  if (move.cls !== 'book') {
    html += `<div class="line">Gewinnchance: ${move.winBefore.toFixed(0)} % → ${move.winAfter.toFixed(0)} % · Zug-Genauigkeit ${move.acc.toFixed(0)} %</div>`;
  }
  el.innerHTML = html;
}

function formatLine(sans, moveNo, color) {
  const out = [];
  let n = moveNo, c = color;
  sans.forEach((s, i) => {
    if (c === 'w') out.push(`${n}. ${s}`);
    else out.push(i === 0 ? `${n}… ${s}` : s);
    if (c === 'b') n++;
    c = c === 'w' ? 'b' : 'w';
  });
  return out.join(' ');
}

function renderGraph() {
  const svg = $('graph');
  const n = R.game.fens.length;
  const W = Math.max(1, n - 1), H = 100;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (!R.evals) {
    svg.innerHTML = `<rect width="${W}" height="${H}" fill="#403d39"/><line x1="0" x2="${W}" y1="50" y2="50" stroke="#777" stroke-width="0.6" vector-effect="non-scaling-stroke"/>`;
    return;
  }
  const y = (w) => H - w; // win% white 0..100
  const pts = R.evals.map((e, i) => `${i},${y(e.win).toFixed(2)}`).join(' ');
  let html = `<rect width="${W}" height="${H}" fill="#403d39"/>
    <polygon points="0,${H} ${pts} ${W},${H}" fill="#f2f2f2"/>
    <line x1="0" x2="${W}" y1="50" y2="50" stroke="#888" stroke-width="1" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/>
    <line x1="${R.ply}" x2="${R.ply}" y1="0" y2="${H}" stroke="#81b64c" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  if (R.review) {
    R.review.moves.forEach((m, i) => {
      if (!['brilliant', 'great', 'blunder', 'mistake', 'miss'].includes(m.cls)) return;
      const e = R.evals[i + 1];
      html += `<line x1="${i + 1}" x2="${i + 1}" y1="${y(e.win) - 0.01}" y2="${y(e.win) + 0.01}" stroke="${CLASSES[m.cls].color}" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    });
  }
  svg.innerHTML = html;
}

$('graph').addEventListener('click', (e) => {
  if (!R.game) return;
  const rect = $('graph').getBoundingClientRect();
  const n = R.game.fens.length - 1;
  go(Math.round(((e.clientX - rect.left) / rect.width) * n));
});

// ---------- controls ----------
$('btnStart').addEventListener('click', () => go(0));
$('btnPrev').addEventListener('click', () => go(R.ply - 1));
$('btnNext').addEventListener('click', () => go(R.ply + 1));
$('btnEnd').addEventListener('click', () => go(R.game.moves.length));
$('btnFlip').addEventListener('click', () => { board.flip(); go(R.ply); });
$('btnBack').addEventListener('click', () => { R.token++; show('home'); });
$('homeLink').addEventListener('click', (e) => { e.preventDefault(); R.token++; show('home'); });

document.addEventListener('keydown', (e) => {
  if ($('review').classList.contains('hidden') || !R.game) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'ArrowLeft') go(R.ply - 1);
  else if (e.key === 'ArrowRight') go(R.ply + 1);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(R.game.moves.length);
  else if (e.key === 'f' || e.key === 'F') { board.flip(); go(R.ply); }
  else return;
  e.preventDefault();
});

// restore last username
try {
  const u = localStorage.getItem('jelly.user');
  if (u) $('username').value = u;
} catch {}

// ---------- app install (PWA) ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
(() => {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let dismissed = false;
  try { dismissed = localStorage.getItem('jelly.installDismissed') === '1'; } catch {}
  if (standalone || dismissed) return;
  const banner = $('installBanner');
  $('installClose').addEventListener('click', () => {
    banner.classList.add('hidden');
    try { localStorage.setItem('jelly.installDismissed', '1'); } catch {}
  });
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    $('installText').textContent = 'Als App installieren: unten auf „Teilen“ ⬆︎ tippen → „Zum Home-Bildschirm“.';
    banner.classList.remove('hidden');
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    $('installText').textContent = 'Jelly als App installieren – startet schneller und funktioniert offline.';
    $('installBtn').classList.remove('hidden');
    banner.classList.remove('hidden');
    $('installBtn').onclick = async () => {
      banner.classList.add('hidden');
      e.prompt();
    };
  });
})();
