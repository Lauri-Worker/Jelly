// Minimal chessboard renderer: squares, pieces, highlights, arrows, move badges.
import { CLASSES } from './review.js';

const FILES = 'abcdefgh';

export class Board {
  constructor(el) {
    this.el = el;
    this.flipped = false;
    this.el.classList.add('board');
    this.squares = document.createElement('div');
    this.squares.className = 'squares';
    this.overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.overlay.setAttribute('viewBox', '0 0 800 800');
    this.overlay.classList.add('arrows');
    this.el.append(this.squares, this.overlay);
    this.state = { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' };
    this.render();
  }

  set(state) {
    this.state = state;
    this.render();
  }

  flip() {
    this.flipped = !this.flipped;
    this.render();
  }

  // Returns [col,row] in display coordinates (0..7, top-left origin)
  coords(sq) {
    const f = FILES.indexOf(sq[0]);
    const r = parseInt(sq[1], 10) - 1;
    return this.flipped ? [7 - f, r] : [f, 7 - r];
  }

  render() {
    const { fen, lastMove, badge, arrows = [], check } = this.state;
    const rows = fen.split(' ')[0].split('/');
    const pieces = {};
    rows.forEach((row, ri) => {
      let fi = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) fi += parseInt(ch, 10);
        else {
          const sq = FILES[fi] + (8 - ri);
          const color = ch === ch.toUpperCase() ? 'w' : 'b';
          pieces[sq] = color + ch.toLowerCase();
          fi++;
        }
      }
    });

    const frag = document.createDocumentFragment();
    for (let dr = 0; dr < 8; dr++) {
      for (let dc = 0; dc < 8; dc++) {
        const f = this.flipped ? 7 - dc : dc;
        const r = this.flipped ? dr : 7 - dr;
        const sq = FILES[f] + (r + 1);
        const d = document.createElement('div');
        d.className = 'sq ' + ((f + r) % 2 ? 'light' : 'dark');
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
          d.classList.add('hl');
          if (badge) d.style.setProperty('--hl', CLASSES[badge].color);
        }
        if (check === sq) d.classList.add('check');
        if (dc === 0) {
          const s = document.createElement('span');
          s.className = 'coord rank';
          s.textContent = r + 1;
          d.append(s);
        }
        if (dr === 7) {
          const s = document.createElement('span');
          s.className = 'coord file';
          s.textContent = FILES[f];
          d.append(s);
        }
        if (pieces[sq]) {
          const p = document.createElement('div');
          p.className = 'pc ' + pieces[sq];
          d.append(p);
        }
        if (badge && lastMove && lastMove.to === sq) {
          const b = document.createElement('div');
          b.className = 'badge';
          b.style.background = CLASSES[badge].color;
          b.textContent = CLASSES[badge].sym;
          b.title = CLASSES[badge].label;
          d.append(b);
        }
        frag.append(d);
      }
    }
    this.squares.replaceChildren(frag);

    // arrows
    const ns = 'http://www.w3.org/2000/svg';
    this.overlay.replaceChildren();
    const defs = document.createElementNS(ns, 'defs');
    this.overlay.append(defs);
    arrows.forEach((a, i) => {
      const id = 'ah' + i;
      const marker = document.createElementNS(ns, 'marker');
      marker.setAttribute('id', id);
      marker.setAttribute('markerWidth', '4');
      marker.setAttribute('markerHeight', '4');
      marker.setAttribute('refX', '2.05');
      marker.setAttribute('refY', '2');
      marker.setAttribute('orient', 'auto');
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', 'M0,0 V4 L3,2 Z');
      path.setAttribute('fill', a.color);
      marker.append(path);
      defs.append(marker);
      const [x1, y1] = this.coords(a.from).map((v) => v * 100 + 50);
      const [x2, y2] = this.coords(a.to).map((v) => v * 100 + 50);
      const len = Math.hypot(x2 - x1, y2 - y1);
      const shorten = 28;
      const ex = x2 - ((x2 - x1) / len) * shorten;
      const ey = y2 - ((y2 - y1) / len) * shorten;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', x1);
      line.setAttribute('y1', y1);
      line.setAttribute('x2', ex);
      line.setAttribute('y2', ey);
      line.setAttribute('stroke', a.color);
      line.setAttribute('stroke-width', '16');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('marker-end', `url(#${id})`);
      line.setAttribute('opacity', '0.85');
      this.overlay.append(line);
    });
  }
}
