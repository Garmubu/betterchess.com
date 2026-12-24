/* Stockfish for the tools and the tests: runs the same build as the site, in a child process.
 *
 *   const engine = Stockfish();
 *   const lines = await engine.analyse(fen, { multipv: 3, depth: 16 });   // or { movetime: 500 }
 *   engine.quit();
 *
 * lines: [{ uci, cp, mate, pv }], best first, scores from the side to move's view
 * (mates are mapped to ±(10000 - 10 * moves), as in the site).
 */
const { spawn } = require('child_process');
const path = require('path');

const FILE = path.join(__dirname, '../src/vendor/stockfish/stockfish-19-lite-single.js');

module.exports = function Stockfish() {
  const child = spawn(process.execPath, [FILE], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buffer = '', current = null, queue = Promise.resolve();
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', chunk => {
    buffer += chunk;
    for (let i; (i = buffer.indexOf('\n')) >= 0; buffer = buffer.slice(i + 1)) if (current) current(buffer.slice(0, i).trim());
  });
  const send = text => child.stdin.write(text + '\n');
  send('uci');

  /* the time limit also covers the rare position where a given depth takes ages to reach */
  function run(fen, { multipv = 1, depth, movetime = 6000 }) {
    return new Promise(resolve => {
      const lines = [];
      current = line => {
        const m = line.match(/ multipv (\d+) .*score (cp|mate) (-?\d+) .*? pv (.+)$/);
        if (m && !/bound/.test(line)) {
          const v = +m[3], mate = m[2] === 'mate' ? v : null, pv = m[4].split(' ');
          lines[m[1] - 1] = { uci: pv[0], cp: mate === null ? v : Math.sign(mate) * 10000 - mate * 10, mate, pv };
        }
        if (line.startsWith('bestmove')) { current = null; resolve(lines.filter(Boolean)); }
      };
      send('setoption name MultiPV value ' + multipv);
      send('position fen ' + fen);
      send('go' + (depth ? ' depth ' + depth : '') + ' movetime ' + movetime);
    });
  }

  return {
    analyse(fen, options = {}) {
      const p = queue.then(() => run(fen, options));
      queue = p.catch(() => {});
      return p;
    },
    quit() { child.stdin.end(); child.kill(); },
  };
};
