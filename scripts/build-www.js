// Copies the game (a plain static site at the repo root) into www/ for Capacitor.
// Capacitor requires a dedicated webDir; the repo root can't be used directly
// because it also contains the ios/ native project and node_modules.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const www = path.join(root, 'www');

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www);

for (const entry of ['index.html', 'src', 'lib', 'assets']) {
  fs.cpSync(path.join(root, entry), path.join(www, entry), { recursive: true });
}

console.log('www/ built');
