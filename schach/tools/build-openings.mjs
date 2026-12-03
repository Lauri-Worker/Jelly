// Rebuilds data/openings.json from the lichess-org/chess-openings TSV files (a.tsv … e.tsv).
// Usage: node tools/build-openings.mjs path/to/tsv-dir
import { Chess } from '../vendor/chess.js';
import fs from 'fs';
import path from 'path';

const dir = process.argv[2] || '.';
const map = {};
const key4 = (fen) => fen.split(' ').slice(0, 4).join(' ');
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const lines = fs.readFileSync(path.join(dir, f + '.tsv'), 'utf8').split('\n').slice(1).filter(Boolean);
  for (const line of lines) {
    const [eco, name, pgn] = line.split('\t');
    const c = new Chess();
    for (const s of pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/)) {
      c.move(s);
      const k = key4(c.fen());
      if (!(k in map)) map[k] = 1; // intermediate book position
    }
    const k = key4(c.fen());
    if (!Array.isArray(map[k]) || map[k][1].length > name.length) map[k] = [eco, name];
  }
}
fs.writeFileSync(new URL('../data/openings.json', import.meta.url), JSON.stringify(map));
console.log(Object.keys(map).length, 'positions');
