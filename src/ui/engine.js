/* Engine access. Stockfish 19 (the "lite" single-threaded build, GPLv3) ships with the site in
 * vendor/stockfish and runs in a Web Worker. While it loads, or if it cannot, the built-in engine
 * of core.js takes over, itself running in a worker built from ChessLib's source.
 *
 * analyse(fen, { multipv, movetime }) → Promise of [{ uci, cp, mate, depth }], best first, scores
 * from the side to move's view. Requests are queued: one analysis at a time.
 */
const STOCKFISH_FILE = 'stockfish-19-lite-single';
const STOCKFISH_LOCAL = 'vendor/stockfish/' + STOCKFISH_FILE;
/* a page opened as a plain file (file://) cannot start a worker from the disk: use a public copy */
const STOCKFISH_CDN = [
  'https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/' + STOCKFISH_FILE,
  'https://unpkg.com/stockfish@19.0.2/bin/' + STOCKFISH_FILE,
];
const STOCKFISH_LOAD_TIMEOUT = 25000;
const DEFAULT_MOVETIME = 800;

const Engine = {
  kind: 'builtin', // 'stockfish' once loaded
  sfName: '',
  sf: null,
  builtin: null,
  pending: new Map(),
  nextId: 0,
  queue: Promise.resolve(),

  get name() {
    return this.kind === 'stockfish' ? this.sfName || 'Stockfish' : t('engine.builtin');
  },

  workerFrom(source, hash) {
    return new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })) + (hash || ''));
  },

  init() {
    this.startBuiltin();
    const sources = /^https?:$/.test(location.protocol) ? [null] : [];
    this.loadStockfish(sources.concat(STOCKFISH_CDN));
  },

  startBuiltin() {
    try {
      this.builtin = this.workerFrom(ChessLib.toString() +
        ';var lib=ChessLib(),pos=lib.create();' +
        'onmessage=function(e){pos.load(e.data.fen);postMessage({id:e.data.id,res:pos.think(e.data.opt)})}');
      this.builtin.onmessage = e => {
        const done = this.pending.get(e.data.id);
        if (done) { this.pending.delete(e.data.id); done(e.data.res); }
      };
      this.builtin.onerror = () => {
        this.builtin = null;
        for (const done of this.pending.values()) done(null);
        this.pending.clear();
      };
    } catch (e) { this.builtin = null; }
  },

  /* tries the sources one after the other; null is the copy shipped with the site */
  loadStockfish([source, ...others]) {
    if (source === undefined) return App.paintEngine();
    let worker;
    try {
      worker = source === null ? new Worker(STOCKFISH_LOCAL + '.js')
        /* the script reads the address of its .wasm file after the "#" */
        : this.workerFrom('importScripts(' + JSON.stringify(source + '.js') + ')', '#' + encodeURIComponent(source + '.wasm'));
    } catch (e) { return this.loadStockfish(others); }

    const fail = () => { clearTimeout(timer); worker.terminate(); worker.onerror = worker.onmessage = null; this.loadStockfish(others); };
    const timer = setTimeout(fail, STOCKFISH_LOAD_TIMEOUT);
    worker.onerror = fail;
    worker.onmessage = e => {
      const line = String(e.data);
      if (line.startsWith('id name')) this.sfName = line.slice(8).replace(/ (Lite|WASM)\b/g, '').trim();
      if (!line.startsWith('uciok')) return;
      clearTimeout(timer);
      worker.onerror = null;
      worker.postMessage('setoption name Hash value 32');
      this.sf = worker;
      this.kind = 'stockfish';
      App.paintEngine();
    };
    worker.postMessage('uci');
  },

  analyse(fen, options) {
    const o = Object.assign({ multipv: 1, movetime: DEFAULT_MOVETIME }, options);
    const run = () => this.kind === 'stockfish' ? this.runStockfish(fen, o) : this.runBuiltin(fen, o);
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => {});
    return p;
  },

  runBuiltin(fen, o) {
    const opt = { multipv: o.multipv, depth: 6, movetime: Math.min(o.movetime, 650) };
    /* without workers, search on the main thread with a shorter budget */
    const inline = () => Chess.create(fen).think(Object.assign({}, opt, { movetime: Math.min(o.movetime, 300), depth: 4 }));
    if (!this.builtin) return sleep(20).then(inline);
    return new Promise(resolve => {
      const id = ++this.nextId;
      this.pending.set(id, res => resolve(res || inline()));
      this.builtin.postMessage({ id, fen, opt });
    });
  },

  runStockfish(fen, o) {
    return new Promise(resolve => {
      const w = this.sf, lines = {};
      let done = false;
      /* Stockfish stuck: drop it for good and answer with the built-in engine */
      const deadline = setTimeout(() => {
        if (done) return;
        done = true;
        this.kind = 'builtin';
        w.terminate();
        App.paintEngine();
        resolve(this.runBuiltin(fen, o));
      }, o.movetime + 8000);

      w.onmessage = e => {
        const line = String(e.data);
        if (done) return;
        if (line.startsWith('info') && line.includes(' pv ')) {
          const info = parseInfo(line);
          if (info) lines[info.multipv] = info;
        } else if (line.startsWith('bestmove')) {
          done = true;
          clearTimeout(deadline);
          resolve(Object.values(lines).sort((a, b) => b.cp - a.cp));
        }
      };
      w.postMessage('setoption name MultiPV value ' + o.multipv);
      w.postMessage('position fen ' + fen);
      w.postMessage('go depth 18 movetime ' + o.movetime);
    });
  },
};

/* "info depth 12 multipv 2 score cp -35 … pv e7e5 …" → { multipv, uci, cp, mate, depth }.
   Mates are mapped to ±(10000 - 10 * moves), like the built-in engine. */
function parseInfo(line) {
  const words = line.split(' ');
  const after = k => { const i = words.indexOf(k); return i < 0 ? null : words[i + 1]; };
  const si = words.indexOf('score');
  if (si < 0 || words.includes('upperbound') || words.includes('lowerbound')) return null;
  const v = +words[si + 2], mate = words[si + 1] === 'mate' ? v : null;
  const cp = mate === null ? v : (mate > 0 ? 10000 - mate * 10 : -10000 - mate * 10);
  return { multipv: +(after('multipv') || 1), uci: after('pv'), cp, mate, depth: +(after('depth') || 0) };
}
