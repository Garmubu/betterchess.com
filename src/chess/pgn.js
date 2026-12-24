/* Reading and writing games in PGN, the format chess.com, Lichess and every chess program use.
 * No dependency on the page: ChessLib only.
 */
const Pgn = {
  /* text → { tags, fen, moves: [uci], games } for the first game of the text (games: how many it holds).
     Comments, variations, annotations and clock times are skipped.
     Throws { code: 'empty' } without any move, { code: 'illegal', move, number } on a move that cannot be played. */
  parse(text, chess) {
    const games = text.replace(/\r/g, '').split(/\n(?=\s*\[Event )/).filter(g => g.trim());
    const source = games[0] || '', tags = {};
    const body = source.replace(/^\s*\[(\w+)\s+"((?:[^"\\]|\\.)*)"\]\s*$/gm, (_, name, value) => {
      tags[name] = value.replace(/\\(.)/g, '$1');
      return '';
    });
    const fen = tags.FEN || chess.START, pos = chess.create(fen), moves = [];
    for (const word of this.words(body)) {
      let san = word.replace(/^\d+\.+/, '').replace(/[!?]+$/, '');
      if (!san || /^[\d.]+$/.test(san)) continue; // a move number
      if (/^0-0/.test(san)) san = san.replace(/0/g, 'O');
      const m = pos.fromSan(san) || pos.fromSan(san.replace(/^([a-h]?x?[a-h][18])([QRBN])/, '$1=$2'));
      if (!m) throw Object.assign(new Error('Illegal move ' + san), { code: moves.length ? 'illegal' : 'empty', move: san, number: Math.floor(moves.length / 2) + 1 });
      moves.push(chess.uci(m));
      pos.make(m);
    }
    if (!moves.length) throw Object.assign(new Error('No move'), { code: 'empty' });
    return { tags, fen, moves, games: games.length };
  },

  /* the move words of a game body, without comments, variations, NAGs and the result */
  words(body) {
    let clean = '', depth = 0, comment = false;
    for (const line of body.split('\n')) {
      let rest = !comment && line[0] === '%' ? '' : line;
      for (const ch of rest) {
        if (comment) { if (ch === '}') comment = false; continue; }
        if (ch === '{') comment = true;
        else if (ch === ';' && !depth) break;
        else if (ch === '(') depth++;
        else if (ch === ')') depth = Math.max(0, depth - 1);
        else if (!depth) clean += ch;
      }
      clean += ' ';
    }
    return clean.split(/\s+/).filter(w => w && !/^(\$\d+|1-0|0-1|1\/2-1\/2|\*)$/.test(w));
  },

  /* o: { tags: { White: '…', … }, fen, sans: ['e4', …], result: '1-0'|'0-1'|'1/2-1/2'|'*' } */
  format(o) {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', custom = o.fen && o.fen !== start;
    const tags = Object.assign({ Event: 'betterchess', Site: '?', Date: '????.??.??', Round: '-', White: '?', Black: '?' }, o.tags, { Result: o.result },
      custom ? { SetUp: '1', FEN: o.fen } : {});
    const head = Object.keys(tags).map(k => '[' + k + ' "' + String(tags[k]).replace(/(["\\])/g, '\\$1') + '"]').join('\n');
    const [, side, , , , number] = (o.fen || start).split(' ');
    let ply = (+number - 1) * 2 + (side === 'b' ? 1 : 0), line = '', body = '';
    const words = [];
    for (const [i, san] of o.sans.entries()) {
      if (ply % 2 === 0) words.push(ply / 2 + 1 + '.');
      else if (i === 0) words.push((ply - 1) / 2 + 1 + '...');
      words.push(san);
      ply++;
    }
    words.push(o.result);
    for (const w of words) { // lines of 80 characters at most, as the standard asks
      if (line && line.length + 1 + w.length > 80) { body += line + '\n'; line = w; }
      else line += (line ? ' ' : '') + w;
    }
    return head + '\n\n' + body + line + '\n';
  },
};

if (typeof module !== 'undefined') module.exports = Pgn;
