// Looks after the offline copy and the Update button.
import { VERSION } from './version.js';

const SW_URL = new URL('../sw.js', import.meta.url);
const supported = 'serviceWorker' in navigator;

// Resolves when a new version has finished downloading, or failed to.
function whenDownloaded(worker) {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state !== 'installing') resolve(worker.state !== 'redundant');
    };
    worker.addEventListener('statechange', check);
    check();
  });
}

// onUpdateReady runs when a newer version is waiting. onOfflineReady runs once
// the app is saved on the device.
export async function startUpdates({ onUpdateReady, onOfflineReady }) {
  if (!supported) throw new Error('This browser has no service workers');
  const container = navigator.serviceWorker;

  // A first install also takes control of the page. Only reload for an update.
  let hadVersion = Boolean(container.controller);
  container.addEventListener('controllerchange', () => {
    if (hadVersion) location.reload();
    hadVersion = true;
  });

  container.ready.then(onOfflineReady);

  const registration = await container.register(SW_URL, {
    scope: new URL('./', SW_URL).href,
    updateViaCache: 'none',
  });

  // With nothing active yet this is a first install, so there's no update to offer.
  const offer = () => {
    if (registration.waiting && registration.active) onUpdateReady();
  };
  const watch = async (worker) => {
    if (worker && (await whenDownloaded(worker))) offer();
  };
  registration.addEventListener('updatefound', () => watch(registration.installing));
  watch(registration.installing);
  offer();
}

export async function useNewVersion() {
  const registration = await navigator.serviceWorker.getRegistration(SW_URL);
  registration?.waiting?.postMessage('use-new-version');
}

// Returns 'current', 'ready', 'coming', 'offline' or 'unsupported'.
export async function checkForUpdate() {
  if (!supported) return 'unsupported';

  let latest;
  try {
    // The time in the address avoids an old copy, which GitHub Pages can serve
    // for up to 10 minutes after a release.
    const response = await fetch(`${SW_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return 'offline';
    latest = (await response.text()).match(/VERSION = '([^']+)'/)?.[1];
  } catch {
    return 'offline';
  }
  if (latest === VERSION) return 'current';

  const registration = await navigator.serviceWorker.getRegistration(SW_URL);
  try {
    await registration?.update();
  } catch {
    return 'coming';
  }
  if (registration?.installing) await whenDownloaded(registration.installing);
  return registration?.waiting ? 'ready' : 'coming';
}
