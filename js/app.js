import { startBackup } from './backup.js';
import { startClub } from './club.js';
import { openStore } from './engine/store.js';
import { startGame } from './game.js';
import { startInstall } from './install.js';
import { loadQuestions } from './packs.js';
import { checkForUpdate, startUpdates, useNewVersion } from './update.js';
import { VERSION } from './version.js';

const $ = (id) => document.getElementById(id);

const UPDATE_MESSAGES = {
  current: "You're up to date.",
  ready: 'A new version is ready.',
  coming: "There's a new version, but it hasn't arrived yet. Try again in 10 minutes.",
  offline: "Can't check at the moment. Are you online?",
  unsupported: "This browser can't save the app for offline use.",
};

function showUpdateBar() {
  $('update-bar').hidden = false;
}

async function onCheckClick() {
  const button = $('check-update');
  button.disabled = true;
  $('update-status').textContent = 'Checking...';
  const result = await checkForUpdate();
  $('update-status').textContent = UPDATE_MESSAGES[result];
  if (result === 'ready') showUpdateBar();
  button.disabled = false;
}

async function start() {
  let store;
  let club;
  let game;
  let backup;
  try {
    store = await openStore();
    club = await startClub(store);
    backup = startBackup({
      store,
      onLoaded: async () => {
        await club.refresh();
        await game?.refresh();
      },
    });
    await backup.refresh();
    $('backup').hidden = false;
  } catch {
    $('storage-error').hidden = false;
    return;
  }
  try {
    const questions = await loadQuestions();
    $('question-count').textContent = `${questions.length} questions loaded`;
    game = await startGame({ store, questions, onHome: backup.refresh });
  } catch {
    $('question-count').textContent = "The questions didn't load. Check your connection and reopen the app.";
    $('tabs').hidden = true;
  }
}

$('version').textContent = `Version ${VERSION}`;
$('check-update').addEventListener('click', onCheckClick);
$('update-now').addEventListener('click', () => {
  $('update-now').disabled = true;
  useNewVersion();
});

startInstall({ button: $('install'), tip: $('install-tip') });
start();
startUpdates({
  onUpdateReady: showUpdateBar,
  onOfflineReady: () => {
    $('offline-status').textContent = 'Saved on this device, so it works offline';
  },
}).catch(() => {
  $('offline-status').textContent = "Couldn't save the app for offline use";
});
