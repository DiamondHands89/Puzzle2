// Copies the game's files into www/, the folder Capacitor packs into the iOS
// and Android apps. Nothing is compiled or bundled: these are the same files
// GitHub Pages serves from the repo root. (Capacitor needs its own folder so
// it doesn't also pack node_modules, android/ and the rest of the repo.)

import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'www');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const item of ['index.html', 'css', 'js', 'assets']) cpSync(join(root, item), join(out, item), { recursive: true });
console.log('copied the game into www/');
