import { startClub } from './club.js';
import { openStore } from './engine/store.js';
import { startInstall } from './install.js';
import { loadPackIndex } from './packs.js';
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

async function showQuestionCount() {
  try {
    const index = await loadPackIndex();
    const total = index.reduce((sum, pack) => sum + pack.count, 0);
    $('question-count').textContent = `${total} questions loaded`;
  } catch {
    $('question-count').textContent = "The questions didn't load. Check your connection and reopen the app.";
  }
}

$('version').textContent = `Version ${VERSION}`;
$('check-update').addEventListener('click', onCheckClick);
$('update-now').addEventListener('click', () => {
  $('update-now').disabled = true;
  useNewVersion();
});

openStore().then(startClub).catch(() => {
  $('storage-error').hidden = false;
});
startInstall({ button: $('install'), tip: $('install-tip') });
showQuestionCount();
startUpdates({
  onUpdateReady: showUpdateBar,
  onOfflineReady: () => {
    $('offline-status').textContent = 'Saved on this device, so it works offline';
  },
}).catch(() => {
  $('offline-status').textContent = "Couldn't save the app for offline use";
});
