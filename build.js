#!/usr/bin/env node
/* Builds the published site: src/index.html with its stylesheet and scripts inlined, next to the
 * files loaded on demand (Stockfish, puzzles, fonts, icons) and the service worker for offline use.
 *
 *   node build.js                                   → dist/
 *   node build.js --title "My chess" --out www --extra my-sync.js
 *
 * --extra (repeatable) adds a script just before src/ui/main.js, so it can register hooks
 * (Store.onSave, Store.migrations…) before the app starts. No dependency needed.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const ASSETS = ['vendor', 'fonts', 'icons', 'data/puzzles.js', 'manifest.webmanifest'];
const read = file => fs.readFileSync(file, 'utf8');
const listFiles = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? listFiles(path.join(dir, f.name)) : [path.join(dir, f.name)]);

function page(title, extras) {
  let html = read(path.join(SRC, 'index.html'));

  /* scripts, in page order, with the extras before main.js */
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => path.join(SRC, m[1]));
  const main = scripts.findIndex(f => f.endsWith(path.join('ui', 'main.js')));
  scripts.splice(main, 0, ...extras.map(f => path.resolve(f)));
  const js = scripts.map(f => '/* ' + path.relative(__dirname, f) + ' */\n' + read(f).trim()).join('\n\n');
  if (/<\/script/i.test(js)) throw new Error('A script contains "</script", which would end the inline block.');

  /* the block of <script> tags (and its comments) becomes one inline script */
  const first = html.search(/<!-- [^>]*-->\n<script src=|<script src=/), last = html.lastIndexOf('</script>') + '</script>'.length;
  html = html.slice(0, first) + '<script>\n' + js + '\n</script>' + html.slice(last);

  return html
    .replace(/<!-- Development page[\s\S]*?-->\n/, '')
    .replace('<html lang="en">', '<html lang="en" data-build="1">')
    .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read(path.join(SRC, 'style.css')).trim() + '\n</style>')
    .replace(/<title>[^<]*<\/title>/, () => '<title>' + title + '</title>')
    .replace(/<h1>[^<]*<\/h1>/, () => '<h1>' + title + '</h1>');
}

function build({ title = 'betterchess', out = path.join(__dirname, 'dist'), extras = [] } = {}) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), page(title, extras));
  for (const asset of ASSETS) fs.cpSync(path.join(SRC, asset), path.join(out, asset), { recursive: true });

  const files = {};
  for (const file of listFiles(out)) {
    const name = path.relative(out, file).split(path.sep).join('/');
    if (!/\.txt$/.test(name)) files[name] = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 12);
  }
  fs.writeFileSync(path.join(out, 'sw.js'), read(path.join(SRC, 'sw.js')).replace('const FILES = {}; // path → content hash, filled in by build.js', () => 'const FILES = ' + JSON.stringify(files, null, 2) + ';'));
  return { out, bytes: listFiles(out).reduce((sum, f) => sum + fs.statSync(f).size, 0) };
}

if (require.main === module) {
  const args = process.argv.slice(2), opts = { extras: [] };
  for (let i = 0; i < args.length; i += 2) {
    const [name, value] = [args[i], args[i + 1]];
    if (value === undefined) { console.error('Missing value after ' + name); process.exit(1); }
    if (name === '--title') opts.title = value;
    else if (name === '--out') opts.out = path.resolve(value);
    else if (name === '--extra') opts.extras.push(value);
    else { console.error('Unknown option ' + name); process.exit(1); }
  }
  const r = build(opts);
  console.log('Wrote ' + path.relative(process.cwd(), r.out) + '/ (' + (r.bytes / 1e6).toFixed(1) + ' MB)');
}

module.exports = build;
