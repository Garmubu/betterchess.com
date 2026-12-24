/* Tactics tab: rated puzzles picked at the player's level in the bank (bank.js), puzzles to review,
 * practice by theme, and the site's own beginner puzzles (data/tactics.js).
 * The theme stays hidden until the player asks for it or solves the puzzle, so that recognising
 * the pattern is part of the exercise; practising a theme on purpose does not count for the Elo.
 *
 * Where a puzzle comes from is its mode: 'rated', 'review', 'theme' (from the bank) or 'basic'.
 */
const PUZZLE_PLACEMENT = 20;   // the first rated puzzles count more
const LEARNT_BOX = 4;          // clean answers in a row after which a bank puzzle or a mistake is forgotten

const Tactics = {
  puzzle: null,

  daily() { return TACTICS[(dayIndex() + 7) % TACTICS.length]; },
  playerColour(x) { return (x.fen.split(' ')[1] === 'b' ? 1 : 0) ^ (x.bank ? 1 : 0); }, // a bank line starts with the opponent's move
  title(x) { return x.bank ? t('tactics.bankPuzzle', { id: x.id }) : t('tactics.puzzle', { n: TACTICS.indexOf(x) + 1 }); },
  /* "White to play and mate in 2." */
  goal(x) {
    const side = this.playerColour(x) ? 'B' : 'W', moves = Math.ceil((x.line.length - (x.bank ? 1 : 0)) / 2);
    return x.line[x.line.length - 1].includes('#') ? t('tactics.mate' + side, { n: moves }) : t('tactics.win' + side);
  },
  due() { return Store.dueIds('tactics'); },

  /* ---- puzzle (a Trainer, see trainer.js) ---- */
  messages: { good: 'tactics.good', wrong: 'tactics.wrong' },
  isActive(tr) { return this.puzzle === tr; },
  /* the last move may also be another listed move, or any other mate when the line ends in mate */
  accepts(tr, m, san, expected, isLast) {
    if (stripCheck(san) === stripCheck(expected)) return true;
    return isLast && (tr.x.alt.includes(san) || (expected.includes('#') && san.includes('#')));
  },
  missed(tr) { this.settle(tr, false); },
  finished(tr) {
    tr.showTheme = true;
    this.settle(tr, tr.clean);
  },
  /* Record the result, once: at the first mistake, or at the end. */
  settle(tr, clean) {
    if (tr.settled) return;
    tr.settled = true;
    const x = tr.x, p = Store.profile.puzzles;
    if (tr.mode === 'rated') {
      const expected = 1 / (1 + Math.pow(10, (x.rating - p.elo) / 400)), k = p.count < PUZZLE_PLACEMENT ? 64 : 24;
      tr.delta = Math.round(k * ((clean ? 1 : 0) - expected)) || (clean ? 1 : -1);
      p.elo = Math.max(100, p.elo + tr.delta);
      p.best = Math.max(p.best, p.elo);
      p.count++;
    }
    if (x.bank && !p.seen.includes(x.id)) {
      p.seen.push(x.id);
      if (p.seen.length > SEEN_SIZE) p.seen.shift();
    }
    /* bank puzzles are only kept to be reviewed: missed ones, until they are known */
    if (x.bank && clean && tr.mode !== 'review') return Store.save();
    const s = Store.recordExercise('tactics', x.id, clean);
    if (x.bank && s.box >= LEARNT_BOX) { delete Store.profile.tactics[x.id]; Store.save(); }
  },

  open(x, mode) {
    this.leave();
    this.puzzle = Object.assign(Trainer.create(this, x.fen, x.line, this.playerColour(x)), { x, mode, showTheme: mode === 'theme', settled: false, delta: 0 });
    App.render();
    scrollTo(0, 0);
    if (x.bank) Trainer.reply(this.puzzle);
    else Sound.play('start');
  },
  /* asking for help, then leaving, is a miss too */
  leave() {
    const z = this.puzzle;
    if (z && !z.done && z.helped) this.settle(z, false);
    this.puzzle = null;
  },
  quit() { this.leave(); App.render(); },

  start(id) { const x = TACTICS.find(q => q.id === id); if (x) this.open(x, 'basic'); },
  startRated() { return this.fromBank(() => PuzzleBank.pick(Store.profile.puzzles.elo), 'rated'); },
  startTheme(theme) { return this.fromBank(() => PuzzleBank.pick(Store.profile.puzzles.elo, theme), 'theme'); },
  startReview() {
    const id = this.due()[0], own = TACTICS.find(q => q.id === id);
    if (!id) return this.quit();
    return own ? this.open(own, 'review') : this.fromBank(() => PuzzleBank.get(id), 'review');
  },
  async fromBank(choose, mode) {
    try { await PuzzleBank.load(); } catch (e) { return toast(t('tactics.bankError')); }
    const x = choose();
    if (x) this.open(x, mode);
    else this.quit();
  },
  next() {
    const { mode, x } = this.puzzle;
    if (mode === 'rated') return this.startRated();
    if (mode === 'theme') return this.startTheme(x.theme);
    if (mode === 'review') return this.startReview();
    /* the next unsolved beginner puzzle after this one, or simply the next one */
    const i = TACTICS.indexOf(x), after = TACTICS.slice(i + 1).concat(TACTICS.slice(0, i + 1));
    this.start((after.find(q => !Store.exercise('tactics', q.id).ok) || after[0]).id);
  },
  again() { const { x, mode } = this.puzzle; this.open(x, mode === 'rated' ? 'theme' : mode); }, // a second try is not rated
  square(sq) { Trainer.square(this.puzzle, sq); },
  state() { return this.puzzle; },
  revealTheme() {
    const z = this.puzzle;
    z.showTheme = true;
    if (z.mode === 'rated') z.helped = true;
    this.paint();
  },
  showMove() {
    if (Trainer.showMove(this.puzzle)) { this.puzzle.showTheme = true; this.paint(); }
  },

  /* ---- screens ---- */
  html() { return this.puzzle ? Trainer.html(false) : this.listHtml(); },

  listHtml() {
    const d = this.daily(), p = Store.profile.puzzles, due = this.due().length;
    const row = x => '<li><button class="op" data-act="puzzle" data-id="' + x.id + '" style="--c:' + sideColour(this.playerColour(x) ? 'b' : 'w') + '">' +
      '<span class="grow"><span class="o-name">' + this.title(x) + '</span><br><span class="o-sub">' + esc(this.goal(x)) + '</span></span>' +
      statusChip(Store.exercise('tactics', x.id), 'tactics.ok', 'tactics') + '</button></li>';
    const cards = Object.keys(THEMES).map(th =>
      '<div class="card theme"><div class="row between"><h3>' + t('theme.' + th) + '</h3>' + keyPiecesHtml(THEMES[th].keyPieces, false) + '</div>' +
      '<p class="small">' + esc(learnText('themes', th)[0]) + '</p>' +
      '<ul class="ops">' + TACTICS.filter(x => x.theme === th).map(row).join('') + '</ul>' +
      button('puzzle-practise', t('tactics.practise'), 'sm', ' data-theme="' + th + '"') + learnHtml('themes', th, false) + '</div>');
    /* two columns, filled alternately */
    const column = parity => '<div class="stack">' + cards.filter((_, i) => i % 2 === parity).join('') + '</div>';
    return '<div class="cols3 two">' +
      '<div class="card glow"><span class="label">' + t('tactics.ratedLabel') + '</span>' +
        '<div class="row between"><div class="elo">' + p.elo + '</div><div class="muted small right">' + t('tactics.ratedLine', { n: p.count, best: p.best }) + '</div></div>' +
        '<p>' + t('tactics.ratedText') + '</p>' + button('puzzle-rated', t('tactics.ratedBtn'), 'primary wide') + '</div>' +
      '<div class="stack">' +
        (due ? '<div class="card review"><h3>' + t('tactics.due', { n: due }) + '</h3><p class="muted small">' + t('tactics.dueText') + '</p>' + button('puzzle-review', t('tactics.dueBtn'), 'primary wide') + '</div>' : '') +
        '<div class="card"><span class="label">' + t('tactics.daily') + ' · ' + this.title(d) + '</span><h2>' + esc(this.goal(d)) + '</h2>' +
          button('puzzle', t('tactics.solve'), 'wide', ' data-id="' + d.id + '"') + '</div>' +
      '</div></div>' +
      '<div class="row between section"><h2>' + t('tactics.themes') + '</h2><span class="chip acc">' +
        t('tactics.count', { a: Store.solvedCount('tactics', TACTICS), b: TACTICS.length }) + '</span></div>' +
      '<p class="muted">' + t('tactics.intro') + '</p>' +
      '<div class="cols">' + column(0) + column(1) + '</div>';
  },

  paint() {
    const z = this.puzzle;
    if (!z || App.view() !== 'tactics') return;
    const x = z.x, skip = x.bank ? 1 : 0, total = Math.ceil((x.line.length - skip) / 2), found = Math.ceil(Math.max(0, z.idx - skip) / 2);
    if (!Trainer.paint(z, this.title(x), Math.min(found, total) + ' / ' + total)) return App.render();
    const theme = t('theme.' + x.theme);
    const delta = z.settled && z.delta ? '<div class="row"><span class="delta ' + (z.delta > 0 ? 'up' : 'down') + '">' + formatDelta(z.delta) + '</span><span>' +
      t('tactics.newElo', { elo: Store.profile.puzzles.elo }) + '</span></div>' : '';

    if (z.done) {
      const result = z.clean ? t('tactics.clean') : z.errors ? t('tactics.errors', { n: z.errors }) : t('tactics.helped');
      $('#trCard').innerHTML = '<div class="card glow"><span class="label">' + t('tactics.solved') + ' · ' + theme + (x.rating ? ' · ' + t('tactics.rating', { n: x.rating }) : '') + '</span>' +
        '<h2>' + esc(this.goal(x)) + '</h2>' + verdict(z.clean, result) + delta + '<p class="line">' + x.line.slice(skip).map(s => esc(localSan(s))).join(' ') + '</p></div>';
      $('#trActions').innerHTML = button('puzzle-next', t(z.mode === 'review' && !this.due().length ? 'tactics.reviewDone' : 'tactics.next'), 'primary') + button('puzzle-again', t('drill.again')) +
        (Trainer.gameOver(z) ? '' : button('puzzle-play', t('drill.continue'))) + button('puzzle-quit', t('tactics.list'));
    } else {
      $('#trCard').innerHTML = '<div class="card"><span class="label">' + (z.showTheme ? t('tactics.theme', { th: theme }) : t('tactics.hidden')) + '</span>' +
        '<h2>' + esc(this.goal(x)) + '</h2>' + Trainer.feedback(z, t('tactics.prompt')) + delta + '</div>';
      $('#trActions').innerHTML = (z.showTheme ? '' : button('puzzle-theme', t('tactics.reveal'), 'sm')) +
        button('puzzle-hint', t('drill.hint'), 'sm') + button('puzzle-show', t('drill.show'), 'sm') +
        button('puzzle-quit', t('drill.quit'), 'sm');
    }
    Trainer.paintLearn(LANG + x.id + z.showTheme, z.showTheme ? learnHtml('themes', x.theme, true) : '');
  },
};
