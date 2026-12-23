// Helps the player add the app to their computer or phone.
const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// iPads can describe themselves as Macs, but Macs don't have touchscreens.
export const isAppleTouch = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function startInstall({ button, tip }) {
  if (isInstalled()) return;

  if (isAppleTouch()) {
    tip.hidden = false;
    return;
  }

  let prompt = null;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    button.hidden = false;
  });
  button.addEventListener('click', async () => {
    button.hidden = true;
    await prompt?.prompt();
    prompt = null;
  });
  addEventListener('appinstalled', () => {
    button.hidden = true;
  });
}
