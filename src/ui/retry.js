/* The player's own mistakes, kept to be played again: "replay your blunder".
 *
 * Every mistake, missed win or blunder made in a game (or found when analysing one) is stored with
 * the engine's best moves of the position. The player is put back in front of the board and must
 * find something better; a mistake is forgotten once it was avoided several times, days apart.
 */
const MAX_MISTAKES = 60;
const RETRY_TOLERANCE = 0.04; // win chance a move may give away and still be accepted

const Mistakes = {
  /* moves: rated move records of one player; keeps the `max` worst ones */
  add(moves, max) {
    const all = Store.profile.mistakes, now = Date.now();
    const worst = moves.filter(x => MISTAKE_CLASSES.includes(x.cls) && x.fen && x.better).sort((a, b) => b.loss - a.loss).slice(0, max || Infinity);
    for (const x of worst) {
      const old = all[this.id(x)];
      all[this.id(x)] = Object.assign({ ok: 0, tries: 0, box: 0, due: now, on: now }, old,
        { fen: x.fen, played: x.san, cls: x.cls, best: x.lines.map(l => ({ uci: l.uci, cp: l.cp })) });
    }
    const ids = Object.keys(all).sort((a, b) => all[a].on - all[b].on);
    for (const id of ids.slice(0, Math.max(0, ids.length - MAX_MISTAKES))) delete all[id];
    if (worst.length) Store.save();
  },
  id(x) { return x.fen.split(' ').slice(0, 2).join(' '); },
  due() { return Store.dueIds('mistakes'); },
};

const Retry = {
  current: null,

  /* ---- a Trainer with a single move to find, see trainer.js ---- */
  messages: { good: 'retry.good', wrong: 'retry.wrong' },
  isActive(tr) { return this.current === tr; },
  /* known by the engine's lines, or else the engine is asked about the position after the move */
  accepts(tr, m, san) {
    const uci = Chess.uci(m), best = winChance(tr.mistake.best[0].cp);
    const known = tr.mistake.best.find(l => l.uci === uci);
    if (known) return best - winChance(known.cp) <= RETRY_TOLERANCE;
    if (san.includes('#')) return true;
    if (san === tr.mistake.played) return false;
    const after = Chess.create(tr.pos.fen());
    after.make(m);
    if (!after.legal().length) return best <= 0.5 + RETRY_TOLERANCE; // stalemate
    return Engine.analyse(after.fen(), { movetime: 500 }).then(lines => lines.length > 0 && best - winChance(-lines[0].cp) <= RETRY_TOLERANCE);
  },
  finished(tr) {
    const s = Store.recordExercise('mistakes', tr.id, tr.clean);
    if (s.box >= LEARNT_BOX) { delete Store.profile.mistakes[tr.id]; Store.save(); }
  },

  /* ids: the mistakes to replay, one after the other */
  start(ids) {
    const queue = ids.filter(id => Store.profile.mistakes[id]);
    if (!queue.length) return this.quit();
    const id = queue[0], mistake = Store.profile.mistakes[id], pos = Chess.create(mistake.fen);
    const line = [pos.san(pos.fromUci(mistake.best[0].uci))];
    this.current = Object.assign(Trainer.create(this, mistake.fen, line, pos.turn()), { id, mistake, queue: queue.slice(1) });
    App.go('review');
    App.render();
    scrollTo(0, 0);
  },
  next() { this.start(this.current.queue); },
  again() { this.start([this.current.id, ...this.current.queue]); },
  quit() { this.current = null; App.render(); }, // back to the analysis, or to its home page

  /* ---- screen ---- */
  paint() {
    const z = this.current;
    if (!z || App.view() !== 'review') return;
    if (!Trainer.paint(z, t('retry.title'), t('retry.left', { n: z.queue.length + 1 }))) return App.render();
    const x = z.mistake, label = t('retry.title') + ' · ' + moveNumber(x.fen) + '<span class="san">' + esc(localSan(x.played)) + '</span> ' + CLASSES[x.cls];
    if (z.done) {
      $('#trCard').innerHTML = '<div class="card glow"><span class="label">' + label + '</span>' + verdict(z.clean, t(z.clean ? 'retry.clean' : 'retry.found')) +
        '<p>' + withSan('retry.best', z.line[0]) + '</p></div>';
      $('#trActions').innerHTML = (z.queue.length ? button('retry-next', t('retry.next'), 'primary') : '') + button('retry-again', t('drill.again')) +
        (Trainer.gameOver(z) ? '' : button('retry-play', t('drill.continue'))) + button('retry-quit', t('retry.back'), z.queue.length ? '' : 'primary');
    } else {
      $('#trCard').innerHTML = '<div class="card"><span class="label">' + label + '</span><h2>' + t('retry.goal') + '</h2>' +
        '<p>' + withSan('retry.played', x.played, { cls: t('class.' + x.cls) }) + '</p>' + Trainer.feedback(z, t('retry.prompt')) + '</div>';
      $('#trActions').innerHTML = button('retry-hint', t('drill.hint'), 'sm') + button('retry-show', t('drill.show'), 'sm') +
        (z.queue.length ? button('retry-next', t('retry.skip'), 'sm') : '') + button('retry-quit', t('drill.quit'), 'sm');
    }
  },
};
