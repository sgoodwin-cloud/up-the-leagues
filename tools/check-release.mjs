// Checks that the offline copy is complete and the version number was raised.
// Run with: npm run check
// To compare with the live version too: node tools/check-release.mjs origin/main
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const FOLDERS = ['css', 'js', 'grounds', 'icons', 'packs'];

const readVersion = (text) => text.match(/VERSION = '([^']+)'/)?.[1];
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

const errors = [];
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const cached = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

const appFiles = ['index.html', 'manifest.webmanifest'];
for (const folder of FOLDERS) {
  for (const file of readdirSync(join(root, folder), { recursive: true, withFileTypes: true })) {
    if (file.isFile()) appFiles.push(join(file.parentPath, file.name).slice(root.length + 1));
  }
}
for (const file of appFiles) {
  if (!cached.includes(file)) errors.push(`${file} is missing from FILES in sw.js, so it won't work offline`);
}
for (const file of cached) {
  if (!existsSync(join(root, file))) errors.push(`${file} is in FILES in sw.js but doesn't exist`);
}

const version = readVersion(sw);
if (version !== readVersion(readFileSync(join(root, 'js/version.js'), 'utf8'))) {
  errors.push('sw.js and js/version.js have different version numbers');
}

const base = process.argv[2];
if (base) {
  let liveSw = null;
  try {
    liveSw = git('show', `${base}:sw.js`);
  } catch {
    // The live branch has no service worker yet, so there's nothing to compare.
  }

  // The player's history and unfinished matches refer to questions by ID.
  const ids = (text) => JSON.parse(text).map((question) => question.id);
  const kept = new Set(readdirSync(join(root, 'packs'))
    .filter((file) => file !== 'index.json')
    .flatMap((file) => ids(readFileSync(join(root, 'packs', file), 'utf8'))));
  for (const file of git('ls-tree', '--name-only', base, 'packs/').trim().split('\n')) {
    if (file === 'packs/index.json') continue;
    for (const id of ids(git('show', `${base}:${file}`))) {
      if (!kept.has(id)) errors.push(`${id} has been removed. Question IDs must never change or go`);
    }
  }
  if (liveSw && readVersion(liveSw) === version) {
    const changed = git('diff', '--name-only', base, '--', 'sw.js', ...appFiles).trim();
    if (changed) errors.push(`These changed but the version is still ${version}:\n  ${changed.replaceAll('\n', '\n  ')}`);
  }
}

for (const error of errors) console.error(`Error: ${error}`);
if (errors.length) process.exit(1);
console.log(`Version ${version}, ${cached.length} files saved for offline use.`);
