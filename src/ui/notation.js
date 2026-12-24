/* How moves, evaluations and ratings are written on screen: shared by games and by the analysis.
 *
 * A move record is { san, uci, from, to, colour, capture, cls, loss, better, evalWhite, fen, lines };
 * everything from cls on is filled by the coach (applyRating) and may be missing.
 */
const stripCheck = san => san.replace(/[+#]/g, '');

/* centipawns, White's view → "+1.4", mates → "+M3" */
function formatEval(cp) {
  if (Math.abs(cp) > 9000) return (cp > 0 ? '+' : '−') + 'M' + Math.max(1, Math.round((10000 - Math.abs(cp)) / 10));
  return (cp > 0 ? '+' : cp < 0 ? '−' : '') + localDecimal((Math.abs(cp) / 100).toFixed(1));
}

/* "1. e4 e5 2. Nf3" for the first `upTo` moves of a line from the start position, in the local notation */
function lineText(line, upTo) {
  return line.slice(0, upTo).map((san, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + esc(localSan(san))).join(' ');
}

/* "3. " or "3… " in front of the move played from this position */
function moveNumber(fen) {
  const [, side, , , , n] = fen.split(' ');
  return n + (side === 'b' ? '…' : '.') + ' ';
}

/* a translated sentence with {san} shown in bold */
function withSan(key, san, vars) {
  const [before, after] = t(key, Object.assign({ san: '\u0000' }, vars)).split('\u0000');
  return esc(before) + '<b>' + esc(localSan(san)) + '</b>' + esc(after || '');
}

/* The coach's box. cls: a move class ("c-blunder") or "soft"; body: HTML. */
function coachBox(cls, label, body) {
  return '<div class="card coach ' + cls + '"' + (cls.startsWith('c-') ? ' aria-live="polite"' : '') + '><span class="label">' + label + '</span>' + body + '</div>';
}
/* A rated move: class, evaluation after it, comment, and the better move if there was one. */
function ratedMoveBox(rec, label) {
  return coachBox('c-' + rec.cls, label + ' · <span class="san">' + esc(localSan(rec.san)) + '</span>',
    '<div class="ttl"><b>' + CLASSES[rec.cls] + '</b>' + t('class.' + rec.cls) + '<span class="chip">' + formatEval(rec.evalWhite) + '</span></div>' +
    '<p>' + esc(t('comment.' + rec.cls)) + '</p>' + (rec.better ? '<p class="better">' + withSan('coach.better', rec.better) + '</p>' : ''));
}

/* The clickable move list. shown: ply on the board. isRated(rec): is its class visible? */
function movesHtml(moves, startFen, shown, isRated) {
  const [, side, , , , fullmove] = startFen.split(' '), offset = side === 'b' ? 1 : 0;
  return moves.map((m, i) => {
    const ply = i + offset, rated = m.cls && isRated(m);
    const number = ply % 2 === 0 || i === 0 ? '<span class="n">' + (+fullmove + Math.floor(ply / 2)) + (ply % 2 ? '…' : '.') + '</span>' : '';
    const title = rated ? ' title="' + esc(t('class.' + m.cls) + (m.better ? ' · ' + localSan(m.better) : '')) + '"' : '';
    const move = '<button data-act="review" data-ply="' + (i + 1) + '"' + (shown === i + 1 ? ' aria-current="true"' : '') +
      ' class="' + (rated ? 'mine c-' + m.cls : '') + '"' + title + '>' + esc(localSan(m.san)) + '</button>';
    return number ? '<span class="numbered">' + number + move + '</span>' : move; // a number never ends a line on its own
  }).join('');
}

/* how many moves of each class */
function tallyHtml(moves) {
  const counts = countClasses(moves);
  return '<div class="tally">' + SUMMARY_CLASSES.map(c =>
    '<div class="c-' + c + '"><b>' + CLASSES[c] + '</b>' + t('class.' + c) + '<span class="k">' + (counts[c] || 0) + '</span></div>').join('') + '</div>';
}

/* the coach's badge, on the square the move arrived on */
const moveBadge = rec => rec && rec.cls ? { sq: rec.to, cls: rec.cls } : null;

function setEvalBar(cpWhite) { $('#evFill').style.height = (winChance(cpWhite) * 100).toFixed(1) + '%'; }
function boardWithEval(flip) {
  return '<div class="bwrap"><div class="evalbar' + (flip ? ' flip' : '') + '" id="evalbar" aria-hidden="true"><i id="evFill"></i></div><div class="board" id="board"></div></div>';
}
