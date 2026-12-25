/* Games against the engine: ranked (no coach, one Elo for rapid, blitz and bullet) or casual
 * (optional live coach, take-backs allowed, clock optional).
 *
 * Flow: on the player's turn the engine analyses the position (pre). After the player's move,
 * the engine analyses the reply position (after); both are used to rate the move, then the bot
 * picks its move from the same analysis. Meanwhile the player can already enter a premove.
 */
const RESULT_KEYS = { w: 'result.win', d: 'result.draw', l: 'result.loss' };
const LOW_TIME_MS = 30000;
const PREMOVE_DELAY = 130; // leaves the time to see and hear the opponent's move
const MISTAKES_PER_GAME = 5;

const Game = {
  current: null,
  lobby: { format: 'rapid', casualClock: true, level: null, colour: 'random', coach: true },

  /* o: { mode: 'ranked'|'casual', kind: 'ranked'|'coached'|'custom' (for "play again"),
          format (key of FORMATS), timed (false: no clock, casual only),
          coach, colour (0|1), botElo, fen (optional start position), opening (optional id) } */
  start(o) {
    const pos = Chess.create(o.fen || Chess.START), format = o.format || 'rapid', ms = FORMATS[format].minutes * 60000;
    const timed = o.mode === 'ranked' || o.timed !== false;
    this.current = Object.assign(newSelection(), {
      pos, mode: o.mode, kind: o.kind, coachOn: !!o.coach, me: o.colour, botElo: o.botElo,
      format, timed, at: Date.now(),
      fens: [pos.fen()], keys: [pos.key()], moves: [],
      clock: [ms, ms], clockStart: ms, tickAt: Date.now(), running: pos.turn(),
      budget: !timed || ms >= 600000 ? 700 : ms >= 180000 ? 300 : 120, // engine time per analysis, in ms
      over: null, done: false, thinking: false,
      pre: null, preFen: '',      // analysis of the position before the player's move
      coach: null,                // null | { pending: true } | { rec }: what the coach box shows
      evalWhite: 0,               // last evaluation, White's view, for the eval bar
      view: -1,                   // ply shown when reviewing, -1 = live
      promo: null, premove: null, resignArmedAt: 0,
      opening: o.opening || null,
      outOfBook: !!o.fen,         // a game from a drill or a puzzle starts out of book
    });
    App.go('play');
    App.render();
    Sound.play('start');
    this.step(this.current);
  },

  state() { return this.current; },
  isCurrent(g) { return this.current === g && !g.over; },
  tick(g) {
    if (g.running < 0 || !g.timed) return;
    const now = Date.now();
    g.clock[g.running] = Math.max(0, g.clock[g.running] - (now - g.tickAt));
    g.tickAt = now;
  },
  /* the side `mover` has just moved: Fischer increment, and the other clock starts */
  switchClock(g, mover) {
    if (g.timed) g.clock[mover] += FORMATS[g.format].increment * 1000;
    g.running = mover ^ 1;
    g.tickAt = Date.now();
  },
  /* evaluation from the player's view → White's view */
  setEval(g, cpForPlayer) { g.evalWhite = g.me === 0 ? cpForPlayer : -cpForPlayer; },

  endState(g) {
    const p = g.pos;
    if (!p.legal().length) return p.inCheck() ? { winner: p.turn() ^ 1, reason: 'mate' } : { winner: -1, reason: 'stalemate' };
    if (p.insufficient()) return { winner: -1, reason: 'material' };
    if (p.half() >= 100) return { winner: -1, reason: 'fifty' };
    const key = p.key();
    if (g.keys.filter(k => k === key).length >= 3) return { winner: -1, reason: 'repetition' };
    return null;
  },

  record(g, rec) {
    g.moves.push(rec);
    g.fens.push(g.pos.fen());
    g.keys.push(g.pos.key());
    const name = Book.openingAt(g.pos.key());
    if (name && !g.outOfBook) g.opening = name;
  },

  step(g) {
    const end = this.endState(g);
    if (end) return this.finish(g, end);
    if (g.pos.turn() !== g.me) return this.botTurn(g, null);
    g.thinking = false;
    const fen = g.pos.fen();
    g.preFen = fen;
    g.pre = Engine.analyse(fen, { multipv: 3, movetime: g.budget });
    g.pre.then(lines => {
      if (this.isCurrent(g) && g.preFen === fen && lines && lines.length) { this.setEval(g, lines[0].cp); this.paintEval(); }
    }, () => {});
    if (g.premove) this.playPremove(g);
    else refreshSelection(g, g.pos, g.me);
    this.paint();
  },

  playerMove(m) {
    const g = this.current;
    this.tick(g);
    const pos = g.pos, uci = Chess.uci(m), prev = g.moves[g.moves.length - 1];
    const inBook = !g.outOfBook && Book.has(pos.key(), uci);
    if (!inBook) g.outOfBook = true;
    const facts = Object.assign(moveFacts(pos, m, prev, inBook), { pre: g.pre });
    const rec = { san: pos.san(m), uci, from: Move.from(m), to: Move.to(m), by: 'me', colour: g.me, cls: null, loss: null };
    rec.capture = playMove(pos, m);
    this.record(g, rec);
    clearSelection(g);
    g.promo = null;
    g.coach = { pending: true };
    this.switchClock(g, g.me);

    const end = this.endState(g);
    if (!end) return this.botTurn(g, { rec, facts });
    /* the player's move ended the game: rate it against the final score */
    g.over = end;
    g.running = -1;
    this.paint();
    const final = end.winner === g.me ? 9990 : 0;
    Promise.resolve(facts.pre)
      .then(pre => { if (pre && pre.length) this.rate(g, rec, facts, pre, null, final); }, () => {})
      .then(() => this.finish(g, end));
  },

  rate(g, rec, facts, pre, after, final) {
    applyRating(rec, facts, pre, after, final);
    this.setEval(g, after ? -after[0].cp : final);
    rec.evalWhite = g.evalWhite;
    g.coach = { rec };
  },

  /* pending: the player's last move, still to be rated with this analysis */
  async botTurn(g, pending) {
    g.thinking = true;
    this.paint();
    const fen = g.pos.fen(), startedAt = Date.now();
    let lines = null;
    try { lines = await Engine.analyse(fen, { multipv: 5, movetime: g.budget }); } catch (e) { /* bot plays without analysis */ }
    if (!this.isCurrent(g)) return;
    if (pending) {
      let pre = null;
      try { pre = await pending.facts.pre; } catch (e) {}
      if (!this.isCurrent(g)) return;
      if (pre && pre.length && lines && lines.length) this.rate(g, pending.rec, pending.facts, pre, lines, null);
      else g.coach = null;
      this.paint();
    }

    const pos = g.pos, key = pos.key();
    let uci = !g.outOfBook && Math.random() < 0.92 ? Book.randomMove(key) : null;
    const fromBook = !!uci;
    if (!uci) { uci = botMove(lines, g.botElo, pos); g.outOfBook = true; }

    /* human-like thinking time, scaled to the time control, short when the bot is low on time */
    const pace = g.clockStart / (FORMATS.rapid.minutes * 60000);
    let think = (g.moves.length < 10 ? 500 + Math.random() * 900 : 900 + Math.random() * 2400) * pace;
    if (g.timed && g.clock[g.me ^ 1] < g.clockStart / 6) think = 300 * pace;
    await sleep(Math.max(0, think - (Date.now() - startedAt)));
    if (!this.isCurrent(g)) return;

    this.tick(g);
    const m = pos.fromUci(uci) || pos.legal()[0];
    const rec = { san: pos.san(m), uci: Chess.uci(m), from: Move.from(m), to: Move.to(m), by: 'bot', colour: g.me ^ 1, cls: null };
    if (lines) {
      const line = lines.find(x => x.uci === rec.uci);
      if (line) this.setEval(g, -line.cp);
    }
    rec.capture = playMove(pos, m);
    this.record(g, rec);
    if (!fromBook) g.outOfBook = true;
    this.switchClock(g, g.me ^ 1);
    g.thinking = false;
    this.step(g);
  },

  finish(g, end) {
    if (g.done) return;
    Object.assign(g, { done: true, over: end, running: -1, thinking: false, promo: null, premove: null });
    clearSelection(g);
    const mine = g.moves.filter(x => x.by === 'me');
    g.accuracy = averageAccuracy(mine);
    g.result = end.winner === g.me ? 'w' : end.winner < 0 ? 'd' : 'l';
    g.delta = 0;
    Mistakes.add(mine, MISTAKES_PER_GAME);

    const rating = Store.rating(g.format);
    if (g.mode === 'ranked') {
      g.delta = eloDelta(g.result === 'w' ? 1 : g.result === 'd' ? 0.5 : 0, rating.games);
      rating.elo = Math.max(100, rating.elo + g.delta);
      rating.best = Math.max(rating.best, rating.elo);
      rating.games++;
      rating.record[g.result]++;
    }
    g.entry = {
      at: g.at, mode: g.mode, format: g.timed ? g.format : null, result: g.result, colour: g.me, elo: rating.elo, delta: g.delta, opponent: g.botElo,
      moves: Math.ceil(g.moves.length / 2), accuracy: g.accuracy, reason: end.reason, opening: g.opening,
      line: g.moves.map(x => x.uci).join(' '), fen: g.fens[0],
    };
    /* a casual game abandoned before any move is not recorded */
    if (g.moves.length >= 2 || g.mode === 'ranked') Store.addGame(g.entry);
    if (this.current === g) {
      this.paint();
      /* checkmate has its own sound, played with the move: no tune on top of it */
      if (end.reason !== 'mate') setTimeout(() => Sound.play({ w: 'win', l: 'lose', d: 'draw' }[g.result]), 60);
    }
  },

  /* ---- player actions ---- */
  square(sq) {
    const g = this.current;
    if (!g || g.over || g.view >= 0 || g.promo) return;
    if (g.pos.turn() !== g.me) return this.premoveSquare(g, sq);
    if (g.premove) return; // it is about to be played
    const moves = pickMove(g, g.pos, sq, g.me);
    if (moves && moves.length > 1) g.promo = moves;
    else if (moves) return this.playerMove(moves[0]);
    this.paintBoard();
  },
  /* During the opponent's turn: choose a move in advance. Any other click cancels it. */
  premoveSquare(g, sq) {
    const chosen = g.sel >= 0 && g.targets.includes(sq), piece = g.pos.get(sq);
    if (chosen) { g.premove = [g.sel, sq]; clearSelection(g); Sound.play('premove'); }
    else if (piece && colourOf(piece) === g.me && g.sel !== sq) { g.premove = null; g.sel = sq; g.targets = premoveTargets(g.pos, sq); }
    else { g.premove = null; clearSelection(g); }
    this.paintBoard();
  },
  /* The opponent has moved: play the premove if it is legal now, forget it otherwise. A pawn promotes to a queen. */
  async playPremove(g) {
    const [from, to] = g.premove, ply = g.moves.length;
    await sleep(PREMOVE_DELAY);
    if (!this.isCurrent(g) || g.moves.length !== ply) return;
    g.premove = null;
    const moves = g.pos.legal().filter(m => Move.from(m) === from && Move.to(m) === to);
    if (moves.length) this.playerMove(autoQueen(moves));
    else this.paintBoard();
  },
  promote(m) {
    const g = this.current;
    if (!g || !g.promo) return;
    g.promo = null;
    if (m) this.playerMove(m);
    else this.paintBoard();
  },
  resign() {
    const g = this.current;
    if (!g || g.over) return;
    if (isArmed(g.resignArmedAt)) { this.tick(g); return this.finish(g, { winner: g.me ^ 1, reason: 'resign' }); }
    g.resignArmedAt = Date.now();
    this.paintActions();
    setTimeout(() => { if (this.isCurrent(g)) this.paintActions(); }, ARM_MS + 100);
  },
  canUndo(g) { return !g.over && g.mode !== 'ranked' && g.pos.turn() === g.me && g.moves.length >= 2; },
  undo() {
    const g = this.current;
    if (!g || !this.canUndo(g)) return;
    g.pos.unmake(); g.pos.unmake();
    g.moves.length -= 2; g.fens.length -= 2; g.keys.length -= 2;
    clearSelection(g);
    g.coach = null;
    g.view = -1;
    g.premove = null;
    this.step(g);
  },
  review(ply) {
    const g = this.current;
    if (!g) return;
    g.view = ply === g.moves.length ? -1 : ply;
    clearSelection(g);
    this.paintBoard(); this.paintMoves(); this.paintActions(); this.paintCoach();
  },
  /* full review of the finished game, in the analysis tab */
  analyse() {
    const g = this.current;
    if (g && g.entry && g.entry.line) Review.openEntry(g.entry);
  },
  quit() { this.current = null; App.render(); },
  again() { App.actions[this.current.kind](); },

  /* ---- screen ---- */
  html() {
    const g = this.current;
    if (!g) return this.lobbyHtml();
    return '<section class="game"><div class="left">' +
      '<div class="pbar" id="pTop"></div>' +
      boardWithEval(g.me === 1) +
      '<div class="pbar" id="pBot"></div></div>' +
      '<div class="side"><div id="coach"></div><div class="moves" id="moves" aria-label="' + t('game.movesAria') + '"></div>' +
      '<div class="row" id="actions"></div><div id="resultBox"></div></div></section>';
  },

  paint() {
    if (App.view() !== 'play' || !this.current) return;
    if (!$('#coach')) return App.render();
    this.paintBars(); this.paintBoard(); this.paintEval(); this.paintCoach(); this.paintMoves(); this.paintActions(); this.paintResult();
  },

  paintBars() {
    const g = this.current, bot = g.me ^ 1;
    const name = Engine.kind === 'stockfish' ? 'Stockfish' : t('engine.short');
    $('#pTop').innerHTML = '<span class="who"><i class="' + (bot ? 'b' : 'w') + '"></i>' + esc(name) + ' · ' + g.botElo +
      (g.thinking && !g.over ? ' <span class="chip">' + t('game.thinking') + '</span>' : '') + '</span><span class="clock" id="ck' + bot + '"></span>';
    $('#pBot').innerHTML = '<span class="who"><i class="' + (g.me ? 'b' : 'w') + '"></i>' + t('game.you') + ' · ' + Store.rating(g.format).elo +
      ' <span class="chip">' + t(g.mode === 'ranked' ? 'game.ranked' : 'game.casual') + ' · ' + formatLabel(g.timed ? g.format : null) + '</span></span>' +
      '<span class="clock" id="ck' + g.me + '"></span>';
    this.paintClocks();
  },

  paintClocks() {
    const g = this.current;
    if (!g) return;
    for (const c of [0, 1]) {
      const el = $('#ck' + c);
      if (!el) continue;
      el.textContent = g.timed ? formatClock(g.clock[c]) : '∞';
      el.className = 'clock' + (g.running === c ? (g.timed && g.clock[c] < LOW_TIME_MS ? ' low' : ' on') : '');
    }
  },

  paintBoard() {
    const g = this.current, el = $('#board');
    if (!el) return;
    const live = g.view < 0, ply = live ? g.moves.length : g.view;
    const pos = live ? g.pos : Chess.create(g.fens[ply]), last = ply > 0 ? g.moves[ply - 1] : null;
    /* the coach badge sits on the player's last rated move, unless the bot has since landed there */
    let badge = null;
    if (g.coachOn) {
      const mine = g.moves.slice(Math.max(0, ply - 2), ply).reverse().find(x => x.by === 'me');
      badge = moveBadge(mine);
      if (badge && last.by === 'bot' && last.to === badge.sq) badge = null;
    }
    drawBoard(el, {
      pos, flip: g.me === 1, last: last ? [last.from, last.to] : null, badge,
      sel: live ? g.sel : -1, targets: live ? g.targets : null, promo: live ? g.promo : null, premove: live ? g.premove : null,
    });
  },

  paintEval() {
    const g = this.current, bar = $('#evalbar');
    if (!bar) return;
    bar.hidden = !g.coachOn;
    setEvalBar(g.evalWhite);
  },

  paintCoach() {
    const g = this.current, el = $('#coach');
    if (!el) return;
    const opening = g.opening ? ' · ' + esc(openingName(openingById(g.opening))) : '';
    /* a reviewed move of the player shows its rating, during the game with the coach, or after any game */
    const reviewed = g.view > 0 ? g.moves[g.view - 1] : null;
    const shown = reviewed && reviewed.by === 'me' && reviewed.cls && (g.coachOn || g.done) ? reviewed
      : g.coachOn && g.view < 0 && g.coach && g.coach.rec && g.coach.rec.cls ? g.coach.rec : null;
    if (shown) el.innerHTML = ratedMoveBox(shown, t('coach.coach'));
    else if (!g.coachOn) el.innerHTML = coachBox('soft', t(g.mode === 'ranked' ? 'coach.ranked' : 'coach.noCoach') + opening, '<p class="muted small">' + t('coach.noFeedback') + '</p>');
    else {
      const state = g.coach && g.coach.pending ? 'coach.analysing' : g.over ? 'coach.over' : g.pos.turn() === g.me ? 'coach.yourTurn' : 'coach.engineThinks';
      el.innerHTML = coachBox('', t('coach.coach') + opening, '<p class="muted">' + t(state) + '</p>');
    }
  },

  paintMoves() {
    const g = this.current, el = $('#moves');
    if (!el) return;
    el.innerHTML = movesHtml(g.moves, g.fens[0], g.view < 0 ? g.moves.length : g.view, m => m.by === 'me' && (g.coachOn || g.done)) ||
      '<span class="muted small">' + t('game.movesEmpty') + '</span>';
    if (g.view < 0) el.scrollTop = el.scrollHeight;
  },

  paintActions() {
    const g = this.current, el = $('#actions');
    if (!el) return;
    let h = '';
    if (g.view >= 0) h += button('live', t('game.live'), 'sm primary');
    if (!g.over) {
      if (g.mode !== 'ranked') h += button('undo', t('game.undo'), 'sm', this.canUndo(g) ? '' : ' disabled');
      h += button('resign', t(isArmed(g.resignArmedAt) ? 'game.resignConfirm' : 'game.resign'), 'sm ko');
    }
    el.innerHTML = h;
  },

  paintResult() {
    const g = this.current, el = $('#resultBox');
    if (!el) return;
    if (!g.done) { el.innerHTML = ''; return; }
    let h = '<div class="card glow result"><span class="label">' + esc(t('reason.' + g.over.reason)) + '</span>' +
      '<h2>' + t(RESULT_KEYS[g.result]) + '</h2>';
    if (g.mode === 'ranked') h += '<div class="row"><span class="delta ' + (g.delta > 0 ? 'up' : g.delta < 0 ? 'down' : '') + '">' + formatDelta(g.delta) + '</span>' +
      '<span>' + t('result.newElo', { elo: Store.rating(g.format).elo }) + '</span></div>';
    if (g.accuracy !== null) h += '<p>' + t('result.accuracy', { n: g.accuracy }) + '</p>';
    h += tallyHtml(g.moves.filter(x => x.by === 'me'));
    if (g.moves.length) h += '<p class="muted small">' + t('result.review') + '</p>' + button('analyse', t('result.analyse'), 'primary wide');
    h += '<div class="row">' + button('again', t('result.again')) + button('lobby', t('result.back')) + '</div></div>';
    el.innerHTML = h;
  },

  /* ---- lobby ---- */
  defaultLevel() { return Math.round(Store.rating(this.lobby.format).elo / 50) * 50; },
  /* options for the three ways to start: ranked always has a clock, casual games follow the switch */
  startRanked() { this.startWith({ mode: 'ranked', kind: 'ranked', coach: false, colour: randInt(2) }); },
  startCoached() { this.startWith({ mode: 'casual', kind: 'coached', coach: true, colour: randInt(2) }); },
  startCustom() {
    const l = this.lobby, colour = { white: 0, black: 1 }[l.colour];
    this.startWith({ mode: 'casual', kind: 'custom', coach: l.coach, colour: colour === undefined ? randInt(2) : colour, botElo: l.level || this.defaultLevel() });
  },
  startWith(o) {
    const l = this.lobby;
    this.start(Object.assign({ format: l.format, timed: o.mode === 'ranked' || l.casualClock, botElo: Store.rating(l.format).elo }, o));
  },

  lobbyHtml() {
    const l = this.lobby, r = Store.rating(l.format), level = l.level || this.defaultLevel();
    const formats = Object.keys(FORMATS).map(f => [f, formatLabel(f)]);
    const colours = [['white', t('lobby.white')], ['random', t('lobby.random')], ['black', t('lobby.black')]];
    return '<div class="card soft lobbybar">' + choices('format', 'format', l.format, formats, t('lobby.format')) +
        '<label class="switch" for="clockSw"><input type="checkbox" id="clockSw"' + (l.casualClock ? ' checked' : '') + '><span>' + t('lobby.clockSwitch') + '</span></label></div>' +
      '<div class="cols3">' +
      '<div class="card glow"><span class="label">' + t('lobby.rankedLabel', { format: t('format.' + FORMATS[l.format].rating) }) + '</span>' +
        '<div class="row between"><div class="elo">' + r.elo + '</div><div class="muted small right">' +
        t('lobby.wdl', r.record) + '<br>' + t('lobby.record', { n: r.best }) + '</div></div>' +
        '<p>' + t('lobby.rankedText', { k: eloK(r.games) / 2 }) + '</p>' +
        (r.games < PLACEMENT_GAMES ? '<p class="muted small">' + t('lobby.placement', { n: PLACEMENT_GAMES - r.games }) + '</p>' : '') +
        button('ranked', t('lobby.rankedBtn'), 'primary wide') + '</div>' +
      '<div class="card"><span class="label">' + t('lobby.coachLabel') + '</span><h2>' + t('lobby.coachTitle') + '</h2>' +
        '<p>' + t('lobby.coachText') + '</p><p class="muted small">' + t('lobby.coachSub', { elo: r.elo }) + '</p>' +
        button('coached', t('lobby.coachBtn'), 'wide') + '</div>' +
      '<div class="card"><span class="label">' + t('lobby.customLabel') + '</span>' +
        '<div class="row between"><label for="lvl">' + t('lobby.level') + '</label><span class="stat-num" id="lvlOut">' + level + '</span></div>' +
        '<input type="range" id="lvl" min="300" max="2500" step="50" value="' + level + '">' +
        choices('colour', 'colour', l.colour, colours, t('lobby.color')) +
        '<label class="switch" for="coachSw"><input type="checkbox" id="coachSw"' + (l.coach ? ' checked' : '') + '><span>' + t('lobby.coachSwitch') + '</span></label>' +
        button('custom', t('lobby.customBtn'), 'wide') + '</div>' +
      '</div>';
  },
};

const formatClock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const formatDelta = d => (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d);
/* clocks */
setInterval(() => {
  const g = Game.current;
  if (!g || g.over || g.running < 0 || !g.timed) return;
  Game.tick(g);
  if (g.clock[g.running] <= 0) return Game.finish(g, { winner: g.running ^ 1, reason: 'time' });
  Game.paintClocks();
}, 200);
