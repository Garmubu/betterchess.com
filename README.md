# betterchess

A free chess trainer that runs entirely in your browser. No account, no server, no ads.

**Play now: https://garmubu.github.io/betterchess.com/**

![Home screen](docs/home.png)

## Why this exists

Good training tools (move-by-move feedback, game review, opening drills, puzzles and an opponent at your level) usually sit behind a subscription. betterchess puts the essentials in a static site that anyone can use, download, host or modify.

## What it does

**Play**

- **Ranked games** in rapid (10 min, 10+5), blitz (3 min, 3+2) and bullet (1 min), with one Elo for each. You start at 500 and Stockfish plays at your current rating: win and it gets stronger, lose and it eases off.
- **Live coach.** Every move is rated as soon as you play it: brilliant, great, best, excellent, good, book, inaccuracy, mistake, miss or blunder. The coach never gives the answer before you move; once you have played, it names the better move.
- **Custom games.** Engine level, colour, coach on or off, with or without a clock.
- Drag and drop or tap-tap, **premoves**, take-backs in casual games.

**Learn from your games**

- **Game review.** Accuracy of both sides, evaluation curve, key moments, every move rated.
- **Replay your blunders.** The positions where you went wrong are kept, and come back until you find something better.
- **PGN import and export.** Paste a game played on chess.com or Lichess to have it reviewed.

**Train**

- **Rated puzzles.** More than 5,000 positions from the Lichess database, picked at your level, with your own puzzle Elo. Missed puzzles come back.
- **15 tactical themes** (fork, pin, skewer, discovered attack, deflection, trapped piece, back-rank mate…), each explained and playable on its own.
- **36 openings, 109 lines.** A main line and the opponent's most common deviations. A line you know comes back later and later (1, 3, 7, 16 days…), a line you missed right away.
- **Understand, not just memorise.** Every opening explains its plan, strengths, weaknesses and key pieces. Every tactic explains what it is, what it is for and when to look for it.

**And also**

- **Works offline** and can be installed like an app, on a phone or a computer.
- **Five languages:** English, French, Spanish, German and Italian, following your browser.
- Original pixel-art pieces and sounds, both made in code.

![Reviewing a game](docs/review.png)

![Replaying a mistake](docs/retry.png)

![Coach rating a move](docs/coach.png)

![A solved puzzle with its theme explained](docs/puzzle.png)

![Opening trainer](docs/openings.png)

<img src="docs/mobile.png" alt="Opening drill on a phone" width="320">

## Run it yourself

- **Online:** fork the repository, then choose *Settings → Pages → Source: GitHub Actions*. Every push to `main` is tested and published.
- **On your computer:** download the repository and serve the `src` folder with any static server, for example `npx serve src` or `python3 -m http.server -d src`. Opening `src/index.html` directly also works, but browsers then refuse to start the bundled Stockfish: it is fetched from a public CDN instead, or replaced by a weaker built-in engine when offline.

There is nothing to install and no backend to deploy.

## How it works

No framework, no bundler, no dependency: plain JavaScript files loaded in order by `src/index.html`.

```
src/
  index.html            the page; works as it is during development
  style.css
  sw.js                 offline cache (only used by the built site)
  chess/                core.js (rules, notation, small built-in engine), pgn.js
  data/                 openings.js, themes.js, tactics.js (beginner puzzles), puzzles.js (Lichess bank, loaded on demand)
  i18n/                 i18n.js (t(), language detection) and one file per language
  ui/
    util.js  board.js  notation.js  pieces.js  sound.js  backdrop.js     shared helpers, board and drag and drop, move lists, sprites, sounds
    store.js            profile in localStorage, spaced repetition, hooks for extra scripts
    engine.js           Stockfish in a Web Worker, built-in engine as fallback
    coach.js            move ratings, bot move choice, Elo
    book.js  bank.js    opening book, puzzle bank
    game.js             games against the engine and the lobby
    trainer.js          shared logic of opening drills, puzzles and mistakes to replay
    openings.js  tactics.js  review.js  retry.js  profile.js  learn.js     the tabs and the explanation panels
    app.js  main.js     tabs, header, click handling (buttons declare data-act="…"), start-up
  vendor/stockfish/     Stockfish 19, lite single-threaded WebAssembly build
  fonts/  icons/
build.js                writes the published site to dist/
tools/                  data builders and checkers, all using Stockfish
test/run.js             tests, no dependency
.github/workflows/      tests on every push, then GitHub Pages
```

## Develop

- Edit the files in `src/`: a reload shows the change.
- `npm test` checks the chess rules, PGN, that every opening and puzzle line is legal, that every language has all the texts, the coach's ratings and the review dates.
- `npm run build` writes the site to `dist/`. Options: `--title`, `--out`, and `--extra file.js` to add your own script before start-up, for example to save the profile somewhere else with `Store.onSave` and `Store.replace`.
- `node tools/check-openings.js` evaluates every opening line with Stockfish.
- `node tools/build-tactics.js` checks the beginner puzzles of `tools/tactics-source.js` with Stockfish, refuses ambiguous ones and writes `src/data/tactics.js`.
- `node tools/build-puzzles.js lichess_db_puzzle.csv` rebuilds the bank from the [Lichess puzzle database](https://database.lichess.org/#puzzles).

## Add a language

1. Copy `src/i18n/en.js` to `src/i18n/<code>.js` (for example `pt.js`), change `I18N.en` to `I18N.pt` and translate the values. Keep the keys. `pieces` holds the piece letters in the order king, queen, rook, bishop, knight.
2. Add `<script src="i18n/pt.js"></script>` next to the other languages in `src/index.html`.
3. Run `npm test`: it lists any missing text or placeholder.

The translations were not reviewed by native speakers yet: corrections are welcome.

## Limits

- The Elo is a home-made scale. It is consistent inside betterchess but is not calibrated against chess.com, Lichess or FIDE ratings.
- Move ratings come from a short search (a fraction of a second per move), and "brilliant" is a heuristic.
- Progress is saved in the browser: it does not follow you to another device, and clearing site data erases it.
- A game in progress is lost if you reload the page.

## Licence

Copyright © 2026 Garmubu. betterchess is free software under the [GNU General Public License, version 3](LICENSE): you may use, study, share and modify it, commercially or not, provided you keep this notice and publish the source code of your version under the same licence.

It includes Stockfish, Lichess puzzles and three fonts under their own licences: see [THIRD-PARTY.md](THIRD-PARTY.md).

---

## En français

betterchess est un entraîneur d'échecs gratuit qui tourne entièrement dans le navigateur, sans compte ni serveur : **https://garmubu.github.io/betterchess.com/**

- **Jouer** : parties classées en rapide, blitz et bullet (un Elo pour chaque) contre Stockfish à ton niveau, entraîneur qui note chaque coup et donne le meilleur une fois que tu as joué, parties personnalisées avec ou sans pendule, prémoves.
- **Apprendre de ses parties** : bilan complet avec courbe et moments clés, « rejoue ta gaffe », import et export PGN.
- **S'entraîner** : plus de 5 000 tactiques classées, 15 thèmes expliqués, 36 ouvertures et leurs variantes avec révision espacée.

Le site marche hors ligne et s'installe comme une application.
