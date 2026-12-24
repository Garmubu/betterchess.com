/* Openings tab: opening of the day, lines to review, the list, and the drill where the player
 * replays a line. Each opening has a main line and variations (the opponent answers differently);
 * every line is recorded and comes back for review on its own (spaced repetition, see store.js).
 */
const Openings = {
  drill: null,

  daily() { return OPENINGS[dayIndex() % OPENINGS.length]; },
  movesCount(o) { return Math.ceil(o.lines[0].length / 2); },

  /* ---- lines: number 0 is the main one ---- */
  lineId(op, n) { return n ? op.id + '~' + n : op.id; },
  parseId(id) {
    const [opId, n] = id.split('~'), op = openingById(opId);
    return op && op.lines[+n || 0] ? { op, n: +n || 0 } : null;
  },
  lineStat(op, n) { return Store.exercise('openings', this.lineId(op, n)); },
  knownLines(op) { return op.lines.filter((_, n) => this.lineStat(op, n).ok).length; },
  due() { return Store.dueIds('openings').filter(id => this.parseId(id)); },
  /* "3… Nf6": where the opponent leaves the main line */
  lineName(op, n) {
    if (!n) return t('openings.mainLine');
    const line = op.lines[n], i = line.findIndex((san, k) => san !== op.lines[0][k]);
    return (Math.floor(i / 2) + 1) + (i % 2 ? '… ' : '. ') + localSan(line[i]);
  },
  /* the line to train now: one to review, else the first one not known yet, else any of them */
  suggestLine(op) {
    const all = op.lines.map((_, n) => n);
    const due = all.find(n => Store.isDue('openings', this.lineId(op, n)));
    if (due !== undefined) return due;
    const unknown = all.find(n => !this.lineStat(op, n).ok);
    return unknown !== undefined ? unknown : randInt(all.length);
  },

  /* ---- drill (a Trainer, see trainer.js) ---- */
  messages: { good: 'drill.good', wrong: 'drill.wrong' },
  isActive(tr) { return this.drill === tr; },
  accepts(tr, m, san, expected) { return stripCheck(san) === stripCheck(expected); },
  finished(tr) { Store.recordExercise('openings', this.lineId(tr.op, tr.n), tr.clean); },

  /* n: line number, chosen by suggestLine when omitted; reviewing: go on with the lines to review */
  start(id, n, reviewing) {
    const op = openingById(id);
    if (!op) return;
    if (n === undefined) n = this.suggestLine(op);
    const me = op.side === 'w' ? 0 : 1;
    this.drill = Object.assign(Trainer.create(this, Chess.START, op.lines[n], me), { op, n, reviewing: !!reviewing, showLine: false });
    App.render();
    if (me === 1) Trainer.reply(this.drill);
  },
  startReview() {
    const next = this.due().map(id => this.parseId(id))[0];
    if (next) this.start(next.op.id, next.n, true);
    else this.quit();
  },
  quit() { this.drill = null; App.render(); },
  square(sq) { Trainer.square(this.drill, sq); },
  state() { return this.drill; },
  toggleLine() {
    const d = this.drill;
    d.showLine = !d.showLine;
    if (d.showLine) d.helped = true;
    this.paint();
  },

  /* ---- screens ---- */
  html() { return this.drill ? Trainer.html(true) : this.listHtml(); },

  listHtml() {
    const d = this.daily(), due = this.due().length;
    const row = o => '<li><button class="op" data-act="drill" data-id="' + o.id + '" style="--c:' + sideColour(o.side) + '">' +
      '<span class="grow"><span class="o-name">' + esc(openingName(o)) + '</span><br>' +
      '<span class="o-sub">' + o.eco + ' · ' + t('tag.' + o.style[0]) + ' · ' + t('openings.lines', { a: this.knownLines(o), b: o.lines.length }) + '</span></span>' +
      statusChip(this.lineStat(o, 0), 'openings.ok', 'openings') + '</button></li>';
    const column = (side, label) => '<div class="stack"><span class="label">' + t(label) + '</span><ul class="ops">' +
      OPENINGS.filter(o => o.side === side).map(row).join('') + '</ul></div>';
    return '<div class="card glow"><span class="label">' + t('openings.daily') + ' · ' + d.eco + '</span>' +
        '<h2>' + esc(openingName(d)) + '</h2><p>' + esc(openingIdea(d)) + '</p>' +
        '<p class="muted small">' + t('openings.youPlay', { side: sideName(d.side === 'b'), n: this.movesCount(d) }) + '</p>' +
        button('drill', t('openings.train'), 'primary wide', ' data-id="' + d.id + '"') + '</div>' +
      learnHtml('openings', d.id, true) +
      (due ? '<div class="card review"><div class="row between"><div class="grow"><h3>' + t('openings.due', { n: due }) + '</h3><p class="muted small">' + t('openings.dueText') + '</p></div>' +
        button('drill-review', t('openings.dueBtn'), 'primary') + '</div></div>' : '') +
      '<div class="row between section"><h2>' + t('openings.all') + '</h2><span class="chip acc">' +
        t('openings.doneCount', { a: Store.solvedCount('openings', OPENINGS), b: OPENINGS.length }) + '</span></div>' +
      '<div class="cols">' + column('w', 'openings.withWhite') + column('b', 'openings.withBlack') + '</div>';
  },

  paint() {
    const d = this.drill;
    if (!d || App.view() !== 'openings') return;
    const op = d.op, line = d.line, n = line.length;
    const mine = upTo => line.slice(0, upTo).filter((_, i) => i % 2 === d.me).length;
    if (!Trainer.paint(d, openingName(op), mine(d.idx) + ' / ' + mine(n))) return App.render();
    $('#trBar').innerHTML = line.map((_, i) => '<i class="' + (i < d.idx ? 'on' : i === d.idx && !d.done ? 'cur' : '') + '"></i>').join('');
    const picker = choices('drill-pick', 'n', d.n, op.lines.map((_, i) => [i, (this.lineStat(op, i).ok ? '✓ ' : '') + this.lineName(op, i)]), t('openings.pickLine'));

    if (d.done) {
      const result = d.clean ? t('drill.clean') : t('drill.errors', { n: d.errors }) + (d.helped ? t('drill.withHelp') : '') + t('drill.replay');
      $('#trCard').innerHTML = '<div class="card glow"><span class="label">' + op.eco + ' · ' + t('drill.finished') + '</span>' +
        '<h2>' + esc(openingName(op)) + '</h2>' + verdict(d.clean, result) +
        '<p class="line">' + lineText(line, n) + '</p>' + picker + '</div>';
      const due = this.due().length, more = d.reviewing ? due > 0 : this.knownLines(op) < op.lines.length;
      $('#trActions').innerHTML = (more && d.clean ? button(d.reviewing ? 'drill-review' : 'drill-next', t(d.reviewing ? 'drill.nextReview' : 'drill.nextLine'), 'primary') : '') +
        button('drill-again', t('drill.again'), more && d.clean ? '' : 'primary') + button('drill-play', t('drill.continue')) + button('drill-quit', t('drill.others'));
    } else {
      const text = d.showLine ? lineText(line, n) : lineText(line, d.idx) + (d.idx < n ? ' <span class="muted">…</span>' : '');
      $('#trCard').innerHTML = '<div class="card"><span class="label">' + op.eco + ' · ' + t('drill.youPlay', { side: sideName(d.me) }) + '</span>' +
        '<p>' + esc(openingIdea(op)) + '</p>' + Trainer.feedback(d, t('drill.prompt')) + '<p class="line">' + text + '</p>' + picker + '</div>';
      $('#trActions').innerHTML = button('drill-hint', t('drill.hint'), 'sm') + button('drill-show', t('drill.show'), 'sm') +
        button('drill-line', t(d.showLine ? 'drill.hideLine' : 'drill.showLine'), 'sm') +
        button('drill-again', t('drill.restart'), 'sm') + button('drill-quit', t('drill.quit'), 'sm');
    }
    Trainer.paintLearn(LANG + op.id, learnHtml('openings', op.id, true));
  },
};

const sideColour = side => side === 'w' ? '#f2f8e6' : '#54745c';
