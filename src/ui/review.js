/* Analysis tab: the full review of a game (played here or imported in PGN), and its home page:
 * mistakes to replay, last games, PGN import.
 *
 * A review analyses every position with the engine, rates the moves of both sides as the coach does,
 * draws the evaluation curve and lists the key moments. It opens at once and fills in as it goes.
 */
const REVIEW_MOVETIME = 250; // engine time per position, in ms
const REVIEW_CONFIRM = 700;
const KEY_CLASSES = ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'];
const KEY_MOMENTS = 8;

const Review = {
  current: null,
  importError: '',

  /* o: { line: [uci], fen, me (0, 1, or null when unknown), white, black, result, tags } */
  open(o) {
    const pos = Chess.create(o.fen), r = Object.assign({ moves: [], fens: [pos.fen()], evals: [], analysed: 0, done: false, view: 0 }, o);
    for (const u of o.line) {
      const m = pos.fromUci(u);
      const rec = { san: pos.san(m), uci: u, from: Move.from(m), to: Move.to(m), colour: pos.turn(), cls: null, loss: null };
      rec.capture = !!pos.get(rec.to) || Move.flag(m) === Move.EN_PASSANT;
      pos.make(m);
      r.moves.push(rec);
      r.fens.push(pos.fen());
    }
    r.flip = r.me === 1;
    this.current = r;
    Retry.current = null;
    App.go('review');
    App.render();
    scrollTo(0, 0);
    this.analyse(r);
  },
  /* a game of the profile's history */
  openEntry(e) {
    const names = [t('game.you'), 'Stockfish (' + e.opponent + ')'];
    this.open({
      at: e.at, line: e.line.split(' '), fen: e.fen || Chess.START, me: e.colour, white: names[e.colour], black: names[e.colour ^ 1],
      result: e.result === 'd' ? '1/2-1/2' : (e.result === 'w') === (e.colour === 0) ? '1-0' : '0-1',
      tags: Object.assign({
        Event: 'betterchess ' + (e.mode === 'ranked' ? 'ranked' : 'casual') + ' game', Date: pgnDate(e.at),
        TimeControl: e.format ? FORMATS[e.format].minutes * 60 + '+' + FORMATS[e.format].increment : '-',
      }, e.opening ? { ECO: openingById(e.opening).eco, Opening: I18N.en.openings[e.opening][0] } : {}),
    });
  },
  openPgn(text) {
    let game;
    try { game = Pgn.parse(text, Chess); } catch (e) {
      this.importError = e.code === 'illegal' ? t('review.illegal', { san: e.move, n: e.number }) : t('review.empty');
      this.pasted = text;
      return App.render();
    }
    this.importError = this.pasted = '';
    if (game.games > 1) toast(t('review.several', { n: game.games }));
    const { White: white = '?', Black: black = '?', Result: result = '*' } = game.tags, mine = Store.profile.pgnName;
    this.open({ line: game.moves, fen: game.fen, me: mine && mine === white ? 0 : mine && mine === black ? 1 : null, white, black, result, tags: game.tags });
  },

  /* ---- analysis ---- */
  async analyse(r) {
    const n = r.moves.length, pos = Chess.create(r.fens[0]);
    let before = null, inBook = r.fens[0] === Chess.START;
    /* the position after i moves: the engine's lines, and the score for the side to move */
    const look = async (i, movetime) => {
      const p = Chess.create(r.fens[i]), over = !p.legal().length;
      const lines = over ? [] : await Engine.analyse(r.fens[i], { multipv: 3, movetime });
      const score = lines.length ? lines[0].cp : over && p.inCheck() ? -9990 : 0;
      r.evals[i] = p.turn() ? -score : score;
      return { lines, score };
    };
    const rate = (i, a, b) => { // move i, from the positions before and after it
      applyRating(r.moves[i], r.moves[i].facts, a.lines, b.lines.length ? b.lines : null, -b.score);
      r.moves[i].evalWhite = r.evals[i + 1];
    };
    for (let i = 0; i <= n; i++) {
      let here = await look(i, REVIEW_MOVETIME);
      if (this.current !== r) return; // another game was opened
      if (i && before.lines.length) {
        rate(i - 1, before, here);
        if (MISTAKE_CLASSES.includes(r.moves[i - 1].cls)) { // a serious verdict deserves a second, longer look
          before = await look(i - 1, REVIEW_CONFIRM);
          here = await look(i, REVIEW_CONFIRM);
          if (this.current !== r) return;
          rate(i - 1, before, here);
        }
      }
      before = here;
      r.analysed = i;
      if (i < n) {
        const m = pos.fromUci(r.moves[i].uci);
        inBook = inBook && Book.has(pos.key(), r.moves[i].uci);
        r.moves[i].facts = moveFacts(pos, m, r.moves[i - 1], inBook);
        pos.make(m);
      }
      this.paintProgress(r);
    }
    r.done = true;
    r.accuracy = [0, 1].map(colour => averageAccuracy(r.moves.filter(x => x.colour === colour)));
    if (r.me !== null) Mistakes.add(this.mine(r), MISTAKES_PER_GAME);
    this.paint();
  },
  mine(r) { return r.moves.filter(x => x.colour === r.me); },
  /* the moves worth looking at: the player's when the side is known, everybody's otherwise */
  keyMoments(r) {
    const weight = x => x.loss || 0.15; // brilliant and great moves lose nothing, but matter
    return r.moves.map((rec, i) => ({ rec, ply: i + 1 }))
      .filter(k => KEY_CLASSES.includes(k.rec.cls) && (r.me === null || k.rec.colour === r.me))
      .sort((a, b) => weight(b.rec) - weight(a.rec)).slice(0, KEY_MOMENTS).sort((a, b) => a.ply - b.ply);
  },
  /* this game's mistakes that are still to be learnt */
  mistakeIds(r) { return this.mine(r).filter(x => MISTAKE_CLASSES.includes(x.cls)).map(x => Mistakes.id(x)).filter(id => Store.profile.mistakes[id]); },

  /* ---- actions ---- */
  square(sq) { Trainer.square(Retry.current, sq); },
  state() { return Retry.current; },
  goTo(ply) {
    const r = this.current;
    if (!r || Retry.current) return;
    r.view = Math.max(0, Math.min(r.moves.length, ply));
    this.paint();
  },
  move(step) { if (this.current) this.goTo(this.current.view + step); },
  /* a click on the curve goes to the nearest move */
  graphClick(el, e) {
    const box = el.getBoundingClientRect();
    this.goTo(Math.round((e.clientX - box.left) / box.width * this.current.moves.length));
  },
  flip() { this.current.flip = !this.current.flip; this.paint(); },
  /* imported game: which side was the player? The name is remembered for the next import. */
  setSide(colour) {
    const r = this.current, name = colour ? r.black : r.white;
    r.me = colour;
    r.flip = colour === 1;
    if (name !== '?') { Store.profile.pgnName = name; Store.save(); }
    if (r.done) Mistakes.add(this.mine(r), MISTAKES_PER_GAME);
    this.paint();
  },
  replay() { Retry.start(this.mistakeIds(this.current)); },
  close() { this.current = null; App.render(); },
  pgn() {
    const r = this.current;
    return Pgn.format({ fen: r.fens[0], sans: r.moves.map(x => x.san), result: r.result, tags: Object.assign({}, r.tags, { White: r.white, Black: r.black }) });
  },
  async copyPgn() {
    try { await navigator.clipboard.writeText(this.pgn()); toast(t('review.copied')); }
    catch (e) { this.downloadPgn(); } // clipboard refused by the browser
  },
  downloadPgn() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([this.pgn()], { type: 'application/x-chess-pgn' }));
    a.download = 'betterchess-' + pgnDate(this.current.at || Date.now()).replace(/\./g, '-') + '.pgn';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },

  /* ---- screens ---- */
  html() { return Retry.current ? Trainer.html(false) : this.current ? this.gameHtml() : this.homeHtml(); },

  homeHtml() {
    const due = Mistakes.due().length, kept = Object.keys(Store.profile.mistakes).length;
    const games = Store.profile.history.map((x, i) => ({ x, i })).filter(g => g.x.line).slice(-10).reverse();
    return '<div class="cols"><div class="stack">' +
        '<div class="card glow"><span class="label">' + t('retry.title') + '</span><h2>' + t('retry.home') + '</h2><p>' + t('retry.homeText') + '</p>' +
          (due ? button('retry-due', t('retry.start', { n: due }), 'primary wide') : '<p class="muted">' + t(kept ? 'retry.later' : 'retry.none', { n: kept }) + '</p>') + '</div>' +
        '<div class="card"><span class="label">' + t('review.importLabel') + '</span><h2>' + t('review.import') + '</h2><p class="muted small">' + t('review.importText') + '</p>' +
          '<textarea id="pgnText" rows="6" spellcheck="false" aria-label="PGN" placeholder="1. e4 e5 2. Nf3 Nc6…">' + esc(this.pasted || '') + '</textarea>' +
          (this.importError ? verdict(false, this.importError) : '') +
          '<div class="row">' + button('pgn-open', t('review.analyse'), 'primary') + '<label class="btn">' + t('review.file') + '<input type="file" id="pgnFile" accept=".pgn,text/plain" hidden></label></div></div>' +
      '</div><div class="stack"><div class="card"><span class="label">' + t('profile.last') + '</span>' +
        (games.length ? '<ul class="hist">' + games.map(g => Profile.gameRow(g.x, button('review-open', t('review.analyse'), 'sm', ' data-index="' + g.i + '"'))).join('') + '</ul>'
          : '<p class="muted">' + t('profile.none') + '</p>') +
      '</div></div></div>';
  },

  gameHtml() {
    const r = this.current;
    return '<section class="game tall"><div class="left"><div class="pbar" id="pTop"></div>' + boardWithEval(r.flip) + '<div class="pbar" id="pBot"></div>' +
        '<div class="row steps">' + [['first', '⏮'], ['back', '◀'], ['forward', '▶'], ['last', '⏭']].map(([k, icon]) =>
          button('step-' + k, '<span aria-hidden="true">' + icon + '</span>', 'sm', ' aria-label="' + t('review.' + k) + '"')).join('') +
          button('review-flip', t('review.flip'), 'sm') + '</div></div>' +
      '<div class="side"><div id="rvSide"></div><div id="coach"></div><div id="rvGraph"></div><div id="rvKeys"></div><div class="moves" id="moves" aria-label="' + t('game.movesAria') + '"></div>' +
        '<div class="row">' + button('pgn-copy', t('review.copy'), 'sm') + button('pgn-save', t('review.save'), 'sm') + button('review-close', t('review.close'), 'sm') + '</div></div></section>';
  },

  paint() {
    if (App.view() !== 'review') return;
    if (Retry.current) return Retry.paint();
    const r = this.current;
    if (!r) return;
    if (!$('#rvGraph')) return App.render();
    const player = (black, el) => {
      $(el).innerHTML = '<span class="who"><i class="' + (black ? 'b' : 'w') + '"></i>' + esc(black ? r.black : r.white) + '</span>' +
        (r.done && r.accuracy[black] !== null ? '<span class="stat-num" title="' + t('review.accuracy') + '">' + r.accuracy[black] + ' %</span>' : '');
    };
    player(r.flip ? 0 : 1, '#pTop');
    player(r.flip ? 1 : 0, '#pBot');
    $('#evalbar').classList.toggle('flip', r.flip);
    const last = r.view ? r.moves[r.view - 1] : null;
    drawBoard($('#board'), { pos: Chess.create(r.fens[r.view]), flip: r.flip, last: last ? [last.from, last.to] : null, badge: moveBadge(last) });
    $('#rvSide').innerHTML = r.me === null ? '<div class="card"><h3>' + t('review.side') + '</h3>' + choices('review-side', 'colour', null, [[0, r.white === '?' ? t('lobby.white') : r.white], [1, r.black === '?' ? t('lobby.black') : r.black]], t('review.side')) +
      '<p class="muted small">' + t('review.sideText') + '</p></div>' : '';
    $('#coach').innerHTML = !last ? coachBox('', t('review.title') + ' · ' + r.result, '<p class="muted">' + t('review.start') + '</p>')
      : last.cls ? ratedMoveBox(last, moveNumber(r.fens[r.view - 1]).trim()) : coachBox('', t('review.title'), '<p class="muted">' + t('coach.analysing') + '</p>');
    $('#moves').innerHTML = movesHtml(r.moves, r.fens[0], r.view, () => true);
    const shown = $('#moves [aria-current]');
    if (shown) $('#moves').scrollTop = shown.offsetTop - $('#moves').offsetTop - 60;
    this.paintProgress(r);
  },

  /* what changes while the engine works: evaluation, curve, key moments */
  paintProgress(r) {
    if (App.view() !== 'review' || Retry.current || this.current !== r || !$('#rvGraph')) return;
    const last = r.view ? r.moves[r.view - 1] : null;
    if (last && last.cls && !$('#coach .ttl')) return this.paint(); // the move on screen has just been rated
    setEvalBar(r.evals[r.view] || 0);
    $('#rvGraph').innerHTML = '<div class="card soft">' + this.graphSvg(r) +
      (r.done ? '' : '<div class="row between small"><span class="muted">' + t('review.progress', { a: r.analysed, b: r.moves.length }) + '</span></div><div class="meter"><i style="width:' + Math.round(100 * r.analysed / r.moves.length) + '%"></i></div>') + '</div>';
    const keys = this.keyMoments(r), mistakes = r.done && r.me !== null ? this.mistakeIds(r).length : 0;
    $('#rvKeys').innerHTML = !keys.length && !r.done ? '' : '<div class="card"><span class="label">' + t('review.keys') + '</span>' +
      (keys.length ? '<div class="keys">' + keys.map(({ rec, ply }) => '<button data-act="review" data-ply="' + ply + '" class="c-' + rec.cls + '"' + (ply === r.view ? ' aria-current="true"' : '') + '>' +
        '<b>' + CLASSES[rec.cls] + '</b>' + moveNumber(r.fens[ply - 1]) + esc(localSan(rec.san)) + '</button>').join('') + '</div>' : '<p class="muted">' + t('review.noKeys') + '</p>') +
      (mistakes ? button('review-replay', t('retry.start', { n: mistakes }), 'primary wide') : '') + '</div>';
  },

  /* White's winning chances after each move, as a filled curve; a dot on each key moment */
  graphSvg(r) {
    const W = 320, H = 96, n = Math.max(1, r.moves.length), X = i => i * W / n, Y = cp => H - winChance(cp) * H;
    const pts = r.evals.map((cp, i) => X(i).toFixed(1) + ' ' + Y(cp).toFixed(1));
    const dots = this.keyMoments(r).map(({ rec, ply }) => '<rect class="c-' + rec.cls + '" x="' + (X(ply) - 3) + '" y="' + (Y(r.evals[ply]) - 3) + '" width="6" height="6"/>').join('');
    return '<svg class="evalgraph" data-act="graph" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + t('review.graph') + '">' +
      (pts.length > 1 ? '<path class="area" d="M0 ' + H + ' L' + pts.join(' L') + ' L' + X(r.evals.length - 1).toFixed(1) + ' ' + H + ' Z"/>' : '') +
      '<line class="mid" x1="0" x2="' + W + '" y1="' + H / 2 + '" y2="' + H / 2 + '"/>' +
      '<line class="now" x1="' + X(r.view) + '" x2="' + X(r.view) + '" y1="0" y2="' + H + '"/>' + dots + '</svg>';
  },
};

const pgnDate = time => { const d = new Date(time); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('.'); };

/* arrow keys move through the game under review */
document.addEventListener('keydown', e => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (step && App.view() === 'review' && Review.current && !Retry.current && !e.target.closest('textarea,input,select')) Review.move(step);
});
