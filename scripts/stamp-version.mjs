// Stamps a fresh version onto every file index.html loads, so players get
// the new game as soon as GitHub Pages publishes it, instead of a mix of old
// and new files from their browser's cache. Run it before every commit that
// changes the game (npm run stamp). It only edits index.html; nothing is built.
//
// The stylesheet and main.js get ?v=… directly. The other modules are
// imported from inside main.js, so an import map tells the browser to fetch
// those with ?v=… too.

import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 12);

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : [];
});
const files = walk(join(root, 'js')).map((p) => './' + relative(root, p).split(sep).join('/')).sort();
const map = Object.fromEntries(files.map((f) => [f, `${f}?v=${v}`]));
const block = `<script type="importmap" id="versions">\n${JSON.stringify({ imports: map }, null, 2).replace(/^/gm, '      ')}\n    </script>`;

let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html.replace(/\s*<script type="importmap" id="versions">[\s\S]*?<\/script>/, '');
html = html.replace(/href="\.\/css\/styles\.css(\?v=\w+)?"/, `href="./css/styles.css?v=${v}"`);
html = html.replace(/src="\.\/js\/main\.js(\?v=\w+)?"/, `src="./js/main.js?v=${v}"`);
html = html.replace(/(\n\s*<link rel="stylesheet")/, `\n    ${block}$1`);
writeFileSync(join(root, 'index.html'), html);
console.log(`index.html stamped with version ${v} (${files.length} modules)`);
