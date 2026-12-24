#!/usr/bin/env node
/* Checks every opening line and variation of src/data/openings.js with Stockfish: lists the moves that
 * give away more than a few percent of winning chances (stricter for the player's moves than for the
 * opponent's), and the evaluation at the end of each line. Gambits are expected to show up.
 *
 *   node tools/check-openings.js [--depth 16] [--only sicilian-najdorf]
 */
const Chess = require('../src/chess/core.js')();
const Stockfish = require('./stockfish.js');
const OPENINGS = require('../src/data/openings.js');

const winChance = cp => 1 / (1 + Math.exp(-0.00368208 * cp));
const option = (name, value) => { const i = process.argv.indexOf(name); return i < 0 ? value : process.argv[i + 1]; };
const depth = +option('--depth', 16), only = option('--only', null);

(async () => {
  const engine = Stockfish(), cache = new Map();
  const evaluate = async pos => {
    const key = pos.key();
    if (!cache.has(key)) cache.set(key, (await engine.analyse(pos.fen(), { depth }))[0]);
    return cache.get(key);
  };
  for (const o of OPENINGS) {
    if (only && o.id !== only) continue;
    const me = o.side === 'w' ? 0 : 1;
    for (const [n, line] of [o.moves, ...o.variants].entries()) {
      const pos = Chess.create(), notes = [];
      let before = await evaluate(pos);
      for (const san of line.split(' ')) {
        const mover = pos.turn();
        const best = pos.san(pos.fromUci(before.uci));
        pos.make(pos.fromSan(san));
        const after = await evaluate(pos), loss = winChance(before.cp) - winChance(-after.cp);
        if (loss > (mover === me ? 0.05 : 0.09)) notes.push((mover === me ? 'player ' : 'opponent ') + san + ' (-' + Math.round(loss * 100) + '%, ' + best + ')');
        before = after;
      }
      const cp = pos.turn() === me ? before.cp : -before.cp;
      console.log((o.id + (n ? '~' + n : '')).padEnd(28) + ' ' + (cp / 100).toFixed(2).padStart(6) + (notes.length ? '  ' + notes.join(', ') : ''));
    }
  }
  engine.quit();
})();
