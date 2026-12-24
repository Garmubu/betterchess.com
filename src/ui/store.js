/* The player's profile, saved in localStorage.
 * Extra scripts (see build.js --extra) can keep it elsewhere too:
 *   Store.onSave(fn)       fn(profileCopy) after every save
 *   Store.replace(raw)     load a profile coming from elsewhere (returns false if it is not valid),
 *                          then App.refreshIfIdle() to redraw without interrupting a game
 *   Store.migrations.push(fn)  fn(raw) → raw, to upgrade old data before it is read
 */
const STORAGE_KEY = 'betterchess';
const PROFILE_VERSION = 2;
const HISTORY_SIZE = 80;
const SEEN_SIZE = 2000;
/* spaced repetition: days before the next review after 1, 2, 3… clean answers in a row */
const REVIEW_DAYS = [1, 3, 7, 16, 35, 90];
function newRating() {
  return { elo: 500, best: 500, games: 0, record: { w: 0, d: 0, l: 0 } }; // record: ranked games won, drawn, lost
}
const DEFAULT_PROFILE = {
  v: PROFILE_VERSION,
  ratings: Object.fromEntries(RATINGS.map(r => [r, newRating()])), // ranked Elo: rapid, blitz, bullet
  puzzles: { elo: 600, best: 600, count: 0, seen: [] }, // rated tactics; seen: ids of the last puzzles played
  history: [],                   // last games, see Game.finish
  /* exercises: id → { ok, tries, at, box, due }, see Store.recordExercise */
  openings: {},                  // opening line ids, see Openings.lineId
  tactics: {},                   // the site's own puzzles, and the bank puzzles to review
  mistakes: {},                  // the player's own mistakes to replay, see Mistakes in retry.js
  sound: true,
  lang: null,                    // null: follow the browser
  savedAt: 0,
};

const Store = {
  profile: clone(DEFAULT_PROFILE),
  synced: false,  // set by a sync script when the profile is also kept in an account
  migrations: [],
  listeners: [],

  normalize(raw) {
    for (const migrate of this.migrations) raw = migrate(raw) || raw;
    if (!raw || raw.v !== PROFILE_VERSION) return null;
    const p = Object.assign(clone(DEFAULT_PROFILE), raw);
    p.ratings = Object.assign(clone(DEFAULT_PROFILE.ratings), raw.ratings); // a rating added later starts fresh
    return p;
  },

  load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const p = saved && this.normalize(JSON.parse(saved));
      if (p) this.profile = p;
    } catch (e) { /* storage unavailable or corrupted: keep the default */ }
  },

  writeLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile)); } catch (e) { /* private mode, quota… */ }
  },

  save() {
    this.profile.savedAt = Date.now();
    this.writeLocal();
    for (const fn of this.listeners) fn(clone(this.profile));
  },

  onSave(fn) { this.listeners.push(fn); },

  replace(raw) {
    const p = this.normalize(clone(raw));
    if (!p) return false;
    this.profile = p;
    this.writeLocal();
    return true;
  },

  reset() {
    this.profile = clone(DEFAULT_PROFILE);
    this.profile.lang = LANG;
    this.save();
  },

  /* exercises come back after a while: bucket is 'openings', 'tactics' or 'mistakes' */
  exercise(bucket, id) {
    return this.profile[bucket][id] || { ok: 0, tries: 0 };
  },
  /* A clean answer moves the exercise one box further, so that it comes back later and later.
     Anything else sends it back to the start: due again right away. */
  recordExercise(bucket, id, clean) {
    const s = this.exercise(bucket, id), now = Date.now(), early = now < this.dueAt(s);
    s.tries++;
    if (clean) s.ok++;
    if (!clean) { s.box = 0; s.due = now; }
    else if (!early) { // done again ahead of time: the date does not move
      s.box = Math.min((s.box || 0) + 1, REVIEW_DAYS.length);
      s.due = now + REVIEW_DAYS[s.box - 1] * DAY_MS;
    }
    s.at = now;
    this.profile[bucket][id] = s;
    this.save();
    return s;
  },
  dueAt(s) {
    if (s.due !== undefined) return s.due;
    return s.ok ? s.at + REVIEW_DAYS[1] * DAY_MS : 0; // recorded before spaced repetition existed
  },
  isDue(bucket, id) {
    const s = this.profile[bucket][id];
    return !!s && Date.now() >= this.dueAt(s);
  },
  /* ids to review now, the oldest first */
  dueIds(bucket) {
    const all = this.profile[bucket];
    return Object.keys(all).filter(id => this.isDue(bucket, id)).sort((a, b) => this.dueAt(all[a]) - this.dueAt(all[b]));
  },
  solvedCount(bucket, list) {
    return list.filter(x => this.exercise(bucket, x.id).ok).length;
  },

  /* the ranked Elo a time control counts for */
  rating(format) { return this.profile.ratings[FORMATS[format].rating]; },

  addGame(entry) {
    const h = this.profile.history;
    h.push(entry);
    if (h.length > HISTORY_SIZE) h.splice(0, h.length - HISTORY_SIZE);
    this.save();
  },
};
