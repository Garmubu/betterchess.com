/* The puzzle bank: thousands of Lichess puzzles (CC0), rated and sorted by theme. The file is
 * big, so it is only loaded the first time the player asks for one of its puzzles.
 */
const BANK_FILE = 'data/puzzles.js';

const PuzzleBank = {
  rows: null,     // [{ id, rating, theme, row }], easiest first
  loading: null,

  load() {
    if (!this.loading) {
      this.loading = this.fetchRows().then(text => {
        this.rows = text.split('\n').map(row => {
          const [id, rating, theme] = row.split(',', 3);
          return { id, rating: +rating, theme, row };
        });
      });
      this.loading.catch(() => { this.loading = null; }); // try again next time
    }
    return this.loading;
  },
  /* a <script> rather than fetch(), which is refused to pages opened from the disk */
  fetchRows() {
    if (typeof PUZZLE_ROWS !== 'undefined') return Promise.resolve(PUZZLE_ROWS);
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = BANK_FILE;
      script.onload = () => resolve(PUZZLE_ROWS);
      script.onerror = () => { script.remove(); reject(new Error('puzzle bank unavailable')); };
      document.head.appendChild(script);
    });
  },

  /* A random puzzle around this rating (of this theme, if given), not seen lately. The window
     widens until something fits; when everything was seen, any puzzle of that level will do. */
  pick(elo, theme) {
    const seen = new Set(Store.profile.puzzles.seen), pool = theme ? this.rows.filter(p => p.theme === theme) : this.rows;
    for (const fresh of [true, false]) {
      for (let width = 60; width < 3000; width *= 1.6) {
        const near = pool.filter(p => Math.abs(p.rating - elo) <= width && (!fresh || !seen.has(p.id)));
        if (near.length >= (theme ? 3 : 8) || (near.length && width > 1500)) return this.decode(near[randInt(near.length)]);
      }
    }
    return null;
  },
  get(id) {
    const p = this.rows.find(x => x.id === id);
    return p ? this.decode(p) : null;
  },

  /* → a puzzle like those of data/tactics.js, except that its line starts with the opponent's move */
  decode(p) {
    const [, , , position, moveText] = p.row.split(','), fen = position + ' 0 1', pos = Chess.create(fen);
    const line = moveText.split(' ').map(u => { const m = pos.fromUci(u), san = pos.san(m); pos.make(m); return san; });
    return { id: p.id, theme: p.theme, rating: p.rating, fen, line, alt: [], bank: true };
  },
};
