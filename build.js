const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

const PUBLIC_FILES = [
  'index.html',
  'style.css',
  'sudoku.js',
  'audio.js',
  'fx.js',
  'catalog.js',
  'game.js',
  'manifest.json',
  'sw.js',
  'icon.svg'
];

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of PUBLIC_FILES) {
  fs.copyFileSync(path.join(ROOT, file), path.join(DIST, file));
}

console.log(`Built ${PUBLIC_FILES.length} static assets into ./dist`);
