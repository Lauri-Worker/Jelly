// Thin promise wrapper around the Stockfish WASM web worker (UCI protocol).

export class Engine {
  constructor(path = 'engine/stockfish-18-lite-single.js') {
    this.worker = new Worker(path);
    this.listeners = [];
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      for (const l of [...this.listeners]) l(line);
    };
    this.ready = this._init();
    this.queue = Promise.resolve();
  }

  send(cmd) {
    this.worker.postMessage(cmd);
  }

  _waitFor(predicate) {
    return new Promise((resolve) => {
      const fn = (line) => {
        if (predicate(line)) {
          this.listeners = this.listeners.filter((l) => l !== fn);
          resolve(line);
        }
      };
      this.listeners.push(fn);
    });
  }

  async _init() {
    const uciok = this._waitFor((l) => l === 'uciok');
    this.send('uci');
    await uciok;
    this.send('setoption name Hash value 64');
    this.send('setoption name MultiPV value 2');
    const ready = this._waitFor((l) => l === 'readyok');
    this.send('isready');
    await ready;
  }

  newGame() {
    this.queue = this.queue.then(async () => {
      await this.ready;
      this.send('ucinewgame');
      const r = this._waitFor((l) => l === 'readyok');
      this.send('isready');
      await r;
    });
    return this.queue;
  }

  /**
   * Analyse a position. Resolves to { lines: [{ cp, mate, pv: [uci...] , depth }] }
   * with scores from the side to move's point of view, sorted by multipv.
   */
  analyse(fen, depth) {
    const job = this.queue.then(async () => {
      await this.ready;
      const lines = [];
      const onInfo = (line) => {
        if (!line.startsWith('info ') || !line.includes(' pv ')) return;
        const tok = line.split(' ');
        const get = (k) => {
          const i = tok.indexOf(k);
          return i >= 0 ? tok[i + 1] : undefined;
        };
        const mpv = parseInt(get('multipv') || '1', 10);
        const d = parseInt(get('depth'), 10);
        const si = tok.indexOf('score');
        if (si < 0) return;
        const type = tok[si + 1];
        const val = parseInt(tok[si + 2], 10);
        if (tok[si + 3] === 'lowerbound' || tok[si + 3] === 'upperbound') return;
        const pv = tok.slice(tok.indexOf('pv') + 1);
        lines[mpv - 1] = {
          depth: d,
          cp: type === 'cp' ? val : null,
          mate: type === 'mate' ? val : null,
          pv,
        };
      };
      this.listeners.push(onInfo);
      const done = this._waitFor((l) => l.startsWith('bestmove'));
      this.send('position fen ' + fen);
      this.send('go depth ' + depth);
      const bm = await done;
      this.listeners = this.listeners.filter((l) => l !== onInfo);
      const best = bm.split(' ')[1];
      const clean = lines.filter(Boolean);
      if (clean.length && best && best !== '(none)' && clean[0].pv[0] !== best) {
        // Should not happen, but keep the engine's final choice authoritative.
        clean[0].pv = [best];
      }
      return { lines: clean };
    });
    this.queue = job.catch(() => {});
    return job;
  }

  terminate() {
    this.worker.terminate();
  }
}
