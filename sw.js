// Keeps a copy of the app on the device so it works offline.
// Raise VERSION here and in js/version.js on every release.
const VERSION = '0.15.0';

// Other apps can share this web address, so only touch caches with this prefix.
const PREFIX = 'up-the-leagues-';
const CACHE = PREFIX + VERSION;

const FILES = [
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/theme.css',
  'grounds/division-1.webp',
  'grounds/division-8.webp',
  'icons/apple-touch-icon.png',
  'icons/crest.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/backup.js',
  'js/club.js',
  'js/element.js',
  'js/engine/answers.js',
  'js/engine/backup.js',
  'js/engine/clubs.js',
  'js/engine/dates.js',
  'js/engine/form.js',
  'js/engine/league.js',
  'js/engine/match.js',
  'js/engine/names.js',
  'js/engine/pick.js',
  'js/engine/rematches.js',
  'js/engine/season.js',
  'js/engine/store.js',
  'js/game.js',
  'js/install.js',
  'js/match.js',
  'js/online-config.js',
  'js/online.js',
  'js/packs.js',
  'js/season-plan.js',
  'js/season.js',
  'js/table.js',
  'js/sync.js',
  'js/tabs.js',
  'js/theme/football.js',
  'js/update.js',
  'js/version.js',
  'packs/english-level-1.json',
  'packs/english-level-2.json',
  'packs/english-level-3.json',
  'packs/english-level-4.json',
  'packs/english-level-5.json',
  'packs/english-level-6.json',
  'packs/english-level-7.json',
  'packs/english-level-8.json',
  'packs/english-level-9.json',
  'packs/english-level-10.json',
  'packs/european-football-level-1.json',
  'packs/european-football-level-2.json',
  'packs/european-football-level-3.json',
  'packs/european-football-level-4.json',
  'packs/european-football-level-5.json',
  'packs/european-football-level-6.json',
  'packs/european-football-level-7.json',
  'packs/european-football-level-8.json',
  'packs/european-football-level-9.json',
  'packs/european-football-level-10.json',
  'packs/football-history-level-1.json',
  'packs/football-history-level-2.json',
  'packs/football-history-level-3.json',
  'packs/football-history-level-4.json',
  'packs/football-history-level-5.json',
  'packs/football-history-level-6.json',
  'packs/football-history-level-7.json',
  'packs/football-history-level-8.json',
  'packs/football-history-level-9.json',
  'packs/football-history-level-10.json',
  'packs/french-level-1.json',
  'packs/french-level-2.json',
  'packs/french-level-3.json',
  'packs/french-level-4.json',
  'packs/french-level-5.json',
  'packs/french-level-6.json',
  'packs/french-level-7.json',
  'packs/french-level-8.json',
  'packs/french-level-9.json',
  'packs/french-level-10.json',
  'packs/geography-level-1.json',
  'packs/geography-level-2.json',
  'packs/geography-level-3.json',
  'packs/geography-level-4.json',
  'packs/geography-level-5.json',
  'packs/geography-level-6.json',
  'packs/geography-level-7.json',
  'packs/geography-level-8.json',
  'packs/geography-level-9.json',
  'packs/geography-level-10.json',
  'packs/german-level-1.json',
  'packs/german-level-2.json',
  'packs/german-level-3.json',
  'packs/german-level-4.json',
  'packs/german-level-5.json',
  'packs/german-level-6.json',
  'packs/german-level-7.json',
  'packs/german-level-8.json',
  'packs/german-level-9.json',
  'packs/german-level-10.json',
  'packs/history-level-1.json',
  'packs/history-level-2.json',
  'packs/history-level-3.json',
  'packs/history-level-4.json',
  'packs/history-level-5.json',
  'packs/history-level-6.json',
  'packs/history-level-7.json',
  'packs/history-level-8.json',
  'packs/history-level-9.json',
  'packs/history-level-10.json',
  'packs/index.json',
  'packs/international-football-level-1.json',
  'packs/international-football-level-2.json',
  'packs/international-football-level-3.json',
  'packs/international-football-level-4.json',
  'packs/international-football-level-5.json',
  'packs/international-football-level-6.json',
  'packs/international-football-level-7.json',
  'packs/international-football-level-8.json',
  'packs/international-football-level-9.json',
  'packs/international-football-level-10.json',
  'packs/maths-level-1.json',
  'packs/maths-level-2.json',
  'packs/maths-level-3.json',
  'packs/maths-level-4.json',
  'packs/maths-level-5.json',
  'packs/maths-level-6.json',
  'packs/maths-level-7.json',
  'packs/maths-level-8.json',
  'packs/maths-level-9.json',
  'packs/maths-level-10.json',
  'packs/premier-league-level-1.json',
  'packs/premier-league-level-2.json',
  'packs/premier-league-level-3.json',
  'packs/premier-league-level-4.json',
  'packs/premier-league-level-5.json',
  'packs/premier-league-level-6.json',
  'packs/premier-league-level-7.json',
  'packs/premier-league-level-8.json',
  'packs/premier-league-level-9.json',
  'packs/premier-league-level-10.json',
  'packs/science-level-1.json',
  'packs/science-level-2.json',
  'packs/science-level-3.json',
  'packs/science-level-4.json',
  'packs/science-level-5.json',
  'packs/science-level-6.json',
  'packs/science-level-7.json',
  'packs/science-level-8.json',
  'packs/science-level-9.json',
  'packs/science-level-10.json',
];

const scope = self.registration.scope;
const home = new URL('index.html', scope).href;

async function saveFiles() {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async (file) => {
    // The version in the address avoids GitHub Pages handing over an old copy.
    const response = await fetch(new URL(`${file}?v=${VERSION}`, scope), { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not save ${file}: ${response.status}`);
    await cache.put(new URL(file, scope).href, response);
  }));
}

async function removeOldCopies() {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

async function respond(request) {
  const cache = await caches.open(CACHE);
  const isHome = request.url.split(/[?#]/)[0] === scope;
  const saved = await cache.match(isHome ? home : request, { ignoreSearch: true });
  return saved ?? fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(saveFiles()));

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldCopies().then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'use-new-version') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method === 'GET' && request.url.startsWith(scope)) {
    event.respondWith(respond(request));
  }
});
