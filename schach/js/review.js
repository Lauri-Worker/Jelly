// Game review: evaluates every position and classifies every move.
import { Chess } from '../vendor/chess.js';

export const CLASSES = {
  brilliant:  { label: 'Brillant',     sym: '!!', color: '#1baca6', text: 'ist brillant' },
  great:      { label: 'Großartig',    sym: '!',  color: '#5c8bb0', text: 'ist ein großartiger Zug' },
  best:       { label: 'Bester Zug',   sym: '★',  color: '#81b64c', text: 'ist der beste Zug' },
  excellent:  { label: 'Exzellent',    sym: '👍', color: '#96bc4b', text: 'ist exzellent' },
  good:       { label: 'Gut',          sym: '✓',  color: '#95b776', text: 'ist gut' },
  book:       { label: 'Theorie',      sym: '📖', color: '#a88865', text: 'ist ein Theoriezug' },
  inaccuracy: { label: 'Ungenauigkeit',sym: '?!', color: '#f0c15c', text: 'ist eine Ungenauigkeit' },
  mistake:    { label: 'Fehler',       sym: '?',  color: '#e58f2a', text: 'ist ein Fehler' },
  miss:       { label: 'Verpasst',     sym: '✕',  color: '#ee6b55', text: 'verpasst eine Chance' },
  blunder:    { label: 'Patzer',       sym: '??', color: '#ca3431', text: 'ist ein Patzer' },
  forced:     { label: 'Erzwungen',    sym: '→',  color: '#97a3ab', text: 'ist erzwungen' },
};
export const CLASS_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const key4 = (fen) => fen.split(' ').slice(0, 4).join(' ');

let openingsPromise = null;
export function loadOpenings() {
  if (!openingsPromise) {
    openingsPromise = fetch('data/openings.json').then((r) => r.json()).catch(() => ({}));
  }
  return openingsPromise;
}

/** Win probability (0-100) for White from an evaluation (lichess model). */
export function winPctWhite(ev) {
  if (ev.mate !== null && ev.mate !== undefined) {
    if (ev.mate === 0) return ev.matedWhite ? 0 : 100;
    return ev.mate > 0 ? 100 : 0;
  }
  const cp = Math.max(-1000, Math.min(1000, ev.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Convert engine line (side-to-move POV) into White POV evaluation. */
function toWhite(line, whiteToMove) {
  const s = whiteToMove ? 1 : -1;
  return {
    cp: line.cp !== null ? line.cp * s : null,
    mate: line.mate !== null ? line.mate * s : null,
  };
}

export function formatEval(ev) {
  if (ev.mate !== null && ev.mate !== undefined) {
    if (ev.mate === 0) return ev.matedWhite ? '0-1' : '1-0';
    return (ev.mate > 0 ? '' : '-') + 'M' + Math.abs(ev.mate);
  }
  if (ev.draw) return '½-½';
  const v = ev.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(2);
}

/** Parse a PGN into a structure with positions and verbose moves. */
export function parseGame(pgn) {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const headers = chess.getHeaders();
  const moves = chess.history({ verbose: true });
  const startFen = moves.length ? moves[0].before : chess.fen();
  const fens = [startFen, ...moves.map((m) => m.after)];
  return { headers, moves, fens };
}

function uciToSan(fen, uciMoves, max = 8) {
  const c = new Chess(fen);
  const out = [];
  for (const u of uciMoves.slice(0, max)) {
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

/** Evaluate all positions of a game. onProgress(done, total). */
export async function evaluateGame(engine, game, depth, onProgress, isCancelled = () => false) {
  await engine.newGame();
  const evals = [];
  for (let i = 0; i < game.fens.length; i++) {
    if (isCancelled()) throw new Error('cancelled');
    const fen = game.fens[i];
    const c = new Chess(fen);
    const whiteToMove = c.turn() === 'w';
    let ev;
    if (c.isCheckmate()) {
      ev = { cp: null, mate: 0, matedWhite: whiteToMove, lines: [] };
    } else if (c.isStalemate() || c.isInsufficientMaterial() || isRepetition(game.fens, i)) {
      ev = { cp: 0, mate: null, draw: true, lines: [] };
    } else {
      const res = await engine.analyse(fen, depth);
      const lines = res.lines.map((l) => ({
        ...toWhite(l, whiteToMove),
        pv: l.pv,
        san: uciToSan(fen, l.pv),
      }));
      ev = { cp: lines[0]?.cp ?? 0, mate: lines[0]?.mate ?? null, lines };
    }
    ev.win = winPctWhite(ev);
    evals.push(ev);
    onProgress?.(i + 1, game.fens.length);
  }
  return evals;
}

function isRepetition(fens, i) {
  const k = key4(fens[i]);
  let n = 0;
  for (let j = i; j >= 0; j -= 2) if (key4(fens[j]) === k) n++;
  return n >= 3;
}

/** Pieces of `color` (value >= 3) that the opponent can win by a legal capture. */
function hangingPieces(fen, color) {
  const c = new Chess(fen);
  const res = new Set();
  if (c.turn() === color) return res; // only meaningful when opponent is to move
  const caps = c.moves({ verbose: true }).filter((m) => m.captured);
  for (const m of caps) {
    const victim = VALUE[m.captured];
    if (victim < 3) continue;
    const attacker = VALUE[m.piece];
    const defended = c.attackers(m.to, color).length > 0;
    if (!defended || attacker < victim) res.add(m.to + m.captured);
  }
  return res;
}

/** Hanging pieces of `color` assuming it were the opponent's turn in `fen`. */
function hangingIfOpponentToMove(fen, color) {
  const parts = fen.split(' ');
  parts[1] = color === 'w' ? 'b' : 'w';
  parts[3] = '-';
  try {
    const c = new Chess(parts.join(' '));
    if (c.isCheck()) return new Set();
    return hangingPieces(parts.join(' '), color);
  } catch {
    return new Set();
  }
}

/** Did the move leave material en prise (a real sacrifice)? */
function isSacrifice(move) {
  const color = move.color;
  const after = hangingPieces(move.after, color);
  if (!after.size) return false;
  const before = hangingIfOpponentToMove(move.before, color);
  const gained = move.captured ? VALUE[move.captured] : 0;
  for (const h of after) {
    const sq = h.slice(0, 2);
    const val = VALUE[h[2]];
    const isMoved = sq === move.to;
    const newlyHanging = isMoved || !before.has(h);
    if (newlyHanging && val > gained + 1) return true;
  }
  return false;
}

/**
 * Classify all moves given evaluations. Returns { moves: [...], accuracy: {w, b}, counts, opening }.
 */
export function classifyGame(game, evals, openings) {
  const out = [];
  let inBook = true;
  let opening = null;

  for (let i = 0; i < game.moves.length; i++) {
    const m = game.moves[i];
    const color = m.color;
    const sign = color === 'w' ? 1 : -1;
    const pov = (w) => (color === 'w' ? w : 100 - w);
    const evB = evals[i];
    const evA = evals[i + 1];
    const winBefore = pov(evB.win);
    const winAfter = pov(evA.win);
    const loss = Math.max(0, winBefore - winAfter);
    const uci = m.from + m.to + (m.promotion || '');
    const bestLine = evB.lines[0];
    const isBest = bestLine ? bestLine.pv[0] === uci : true;
    const legalCount = new Chess(m.before).moves().length;

    let cls;
    const bookEntry = openings[key4(m.after)];
    if (inBook && bookEntry) {
      cls = 'book';
      if (Array.isArray(bookEntry)) opening = { eco: bookEntry[0], name: bookEntry[1] };
    } else {
      inBook = false;
      if (legalCount === 1) cls = 'forced';
      else if (isBest) cls = 'best';
      else if (loss < 2) cls = 'excellent';
      else if (loss < 5) cls = 'good';
      else if (loss < 10) cls = 'inaccuracy';
      else if (loss < 20) cls = 'mistake';
      else cls = 'blunder';

      // Mate-specific adjustments: missing a forced mate while still clearly winning is
      // an inaccuracy at most; walking into a forced mate is always a blunder.
      if (evB.mate !== null && evB.mate * sign > 0 && !(evA.mate !== null && evA.mate * sign > 0)) {
        if (winAfter > 90 && (cls === 'mistake' || cls === 'blunder')) cls = 'inaccuracy';
      }
      if (evA.mate !== null && evA.mate * sign < 0 && !(evB.mate !== null && evB.mate * sign < 0)) {
        cls = 'blunder';
      }

      const prev = out[i - 1];
      // Miss: the opponent just erred and we failed to punish it, without making
      // our position worse than it was before their error.
      if ((cls === 'mistake' || cls === 'blunder' || cls === 'inaccuracy') && prev &&
          ['mistake', 'blunder', 'miss'].includes(prev.cls) && loss >= 8) {
        const winBeforeOppErr = pov(evals[i - 1].win);
        if (winAfter >= winBeforeOppErr - 5) cls = 'miss';
      }

      if (cls === 'best' || cls === 'excellent') {
        const second = evB.lines[1];
        const secondWin = second ? pov(winPctWhite(second)) : null;
        if ((winBefore < 97 || isBest) && winAfter >= 50 && m.piece !== 'k' && isSacrifice(m)) {
          cls = 'brilliant';
        } else if (isBest && second && winBefore < 97 && winBefore - secondWin >= 15) {
          const recapture = prev && game.moves[i - 1].captured && game.moves[i - 1].to === m.to;
          if (!recapture) cls = 'great';
        }
      }
    }

    // Per-move accuracy (lichess formula).
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669 + 1));

    out.push({
      ...m,
      ply: i + 1,
      cls,
      loss,
      acc,
      winBefore,
      winAfter,
      bestSan: bestLine?.san[0] ?? null,
      bestUci: bestLine?.pv[0] ?? null,
      bestLineSan: bestLine?.san ?? [],
    });
  }

  const accuracy = { w: gameAccuracy(out, evals, 'w'), b: gameAccuracy(out, evals, 'b') };
  const counts = { w: {}, b: {} };
  for (const k of Object.keys(CLASSES)) { counts.w[k] = 0; counts.b[k] = 0; }
  for (const m of out) counts[m.color][m.cls]++;
  return { moves: out, accuracy, counts, opening };
}

/** Lichess-style game accuracy: mean of volatility-weighted mean and harmonic mean. */
function gameAccuracy(moves, evals, color) {
  const wins = evals.map((e) => e.win);
  const n = wins.length;
  const win = Math.max(2, Math.min(8, Math.floor(n / 10)));
  const weights = [];
  for (let i = 0; i < moves.length; i++) {
    const s = Math.max(0, i + 1 - win);
    const slice = wins.slice(s, Math.max(s + 2, i + 2));
    const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
    const sd = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length);
    weights.push(Math.max(0.5, Math.min(12, sd)));
  }
  let ws = 0, wsum = 0, hs = 0, cnt = 0;
  moves.forEach((m, i) => {
    if (m.color !== color) return;
    const a = Math.max(0.01, m.acc);
    ws += a * weights[i];
    wsum += weights[i];
    hs += 1 / a;
    cnt++;
  });
  if (!cnt) return null;
  const weighted = ws / wsum;
  const harmonic = cnt / hs;
  return Math.max(0, Math.min(100, (weighted + harmonic) / 2));
}

export function explain(m) {
  const c = CLASSES[m.cls];
  let s = `${m.san} ${c.text}.`;
  if (['inaccuracy', 'mistake', 'blunder', 'miss'].includes(m.cls) && m.bestSan) {
    s += ` Besser war ${m.bestSan}.`;
  } else if (['good', 'excellent'].includes(m.cls) && m.bestSan) {
    s += ` Der beste Zug war ${m.bestSan}.`;
  }
  return s;
}
