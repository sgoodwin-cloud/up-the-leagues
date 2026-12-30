// Keeps this device and the online copy the same, and looks after signing in.
// The game never waits for this for long, and works without it.
import { describeClub, howToConnect, sortRecords } from './engine/clubs.js';
import { createBackup } from './engine/backup.js';
import { localDate } from './engine/dates.js';
import { protectStorage } from './engine/store.js';
import { exchange, needsRenewing, renew, signIn, signOut } from './online.js';

const $ = (id) => document.getElementById(id);

const BATCH = 500;
const SAVE_DELAY = 1000;
const FIRST_RETRY = 15_000;
const LAST_RETRY = 5 * 60_000;
const MATCH_WAIT = 3000;

const SIGN_IN_PROBLEMS = {
  'wrong-details': "That email or password isn't right.",
  offline: "Can't reach the online copy. Check your connection and try again.",
  busy: 'Too many tries. Wait a few minutes, then try again.',
  'not-a-player': "That login isn't set up for this game.",
};

// Stops two tabs syncing or renewing the sign-in at the same moment.
const oneAtATime = (task) =>
  (navigator.locks ? navigator.locks.request('up-the-leagues-online', task) : task());

const updates = (count) => `${count} ${count === 1 ? 'update' : 'updates'}`;

// onChanged runs when records arrive from another device, or a club is swapped.
// saveFile hands the player a backup file.
export async function startSync({ store, onChanged, saveFile }) {
  let signedIn = Boolean(await store.getOnline('session'));
  // 'saved', 'working', or the code of what went wrong.
  let state = 'working';
  let running = null;
  let runAgain = false;
  let timer = null;
  let retryAfter = FIRST_RETRY;

  async function show() {
    const waiting = signedIn ? await store.waitingCount() : 0;
    $('sign-in-open').hidden = signedIn || !$('sign-in-form').hidden;
    $('online-about').hidden = signedIn;
    $('sign-out').hidden = !signedIn;
    $('backup-about').textContent = signedIn
      ? "A backup file is an extra copy to keep. Loading one adds to what's here and never removes anything."
      : "Your progress is only on this device. Save a backup file to keep it safe or move it to another device. Loading one adds to what's here and never removes anything.";
    $('online-state').hidden = !signedIn && state !== 'signed-out';
    $('online-state').textContent =
      state === 'signed-out' ? 'This device has been signed out. Sign in again to carry on saving online. Your progress is safe here.'
        : state === 'not-a-player' ? "This login isn't set up for this game. Your progress is safe on this device."
          : state === 'saved' && !waiting ? 'Saved online'
            : state === 'saved' || state === 'working' ? 'Saving online...'
              : `Can't save online at the moment. ${waiting ? `${updates(waiting)} waiting, and safe on this device.` : 'It will try again.'}`;
    $('aside').hidden = !(await store.allAside()).length;
  }

  // Gives task a sign-in that works, renewing it if it has run out.
  async function withSession(task) {
    let session = await store.getOnline('session');
    if (!session) return null;
    const renewed = async () => {
      session = await renew(session);
      await store.setOnline('session', session);
    };
    if (needsRenewing(session)) await renewed();
    try {
      return await task(session);
    } catch (error) {
      if (error.code !== 'expired') throw error;
      await renewed();
      return task(session);
    }
  }

  // Sends everything waiting and fetches everything new. Returns how much changed here.
  async function exchangeAll() {
    let changed = 0;
    for (let more = true; more;) {
      const sent = await store.waitingChanges(BATCH);
      const cursor = await store.getOnline('cursor') ?? 0;
      const answer = await withSession((session) =>
        exchange(session, sent.map(({ kind, id, data }) => ({ kind, id, data })), cursor));
      if (!answer) return changed;
      changed += await store.applyOnline({ sent, records: answer.records, cursor: answer.cursor });
      more = answer.more || sent.length === BATCH;
    }
    return changed;
  }

  function later(delay) {
    clearTimeout(timer);
    timer = setTimeout(syncNow, delay);
  }

  async function run() {
    let changed = 0;
    try {
      do {
        runAgain = false;
        changed += await oneAtATime(exchangeAll);
      } while (runAgain);
      state = 'saved';
      retryAfter = FIRST_RETRY;
    } catch (error) {
      state = error.code ?? 'failed';
      if (state === 'signed-out') {
        signedIn = false;
        await store.setOnline('session', undefined);
      } else if (state !== 'not-a-player') {
        later(retryAfter);
        retryAfter = Math.min(retryAfter * 2, LAST_RETRY);
      }
    }
    if (changed) await onChanged();
    await show();
    return changed;
  }

  // Never fails. Returns how many records changed on this device.
  function syncNow() {
    if (!signedIn) return Promise.resolve(0);
    clearTimeout(timer);
    if (running) runAgain = true;
    else running = run().finally(() => { running = null; });
    return running;
  }

  // Fetches the latest before a match, but doesn't hold the match up for long.
  const catchUp = () => Promise.race([
    syncNow(),
    new Promise((resolve) => { setTimeout(resolve, MATCH_WAIT, 0); }),
  ]);

  async function download(session) {
    const records = [];
    let cursor = 0;
    for (let more = true; more;) {
      const answer = await exchange(session, [], cursor);
      records.push(...answer.records);
      ({ cursor, more } = answer);
    }
    return { records, cursor };
  }

  function describe(list, club) {
    const { name, season, matches, lastPlayed } = describeClub(club);
    const lines = [
      name ?? 'No name yet',
      season ? `Season ${season}` : 'No season started',
      `${matches} ${matches === 1 ? 'match' : 'matches'} finished`,
      ...(lastPlayed ? [`Last played ${new Date(lastPlayed).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`] : []),
    ];
    list.replaceChildren(...lines.map((line) => {
      const item = document.createElement('li');
      item.textContent = line;
      return item;
    }));
  }

  // Resolves with 'combine', 'replace' or '' if the player backs out.
  function askWhichClub(here, online) {
    const dialog = $('club-choice');
    describe($('club-here'), here);
    describe($('club-online'), online);
    dialog.returnValue = '';
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => resolve(dialog.returnValue), { once: true });
    });
  }

  // Returns false if the player backed out.
  async function connect(email, password) {
    const session = await signIn(email, password);
    if (await store.getOnline('owner') === session.userId) {
      await store.setOnline('session', session);
      return true;
    }
    const online = await download(session);
    const here = await store.allRecords();
    const club = sortRecords(online.records);
    let choice = howToConnect(here, club);
    if (choice === 'ask') choice = await askWhichClub(here, club);
    if (!choice) {
      signOut(session).catch(() => {});
      return false;
    }
    await store.connect({ session, choice, ...online });
    return true;
  }

  $('sign-in-open').addEventListener('click', () => {
    $('sign-in-form').hidden = false;
    $('sign-in-open').hidden = true;
  });
  $('sign-in-cancel').addEventListener('click', () => {
    $('sign-in-form').hidden = true;
    $('sign-in-password').value = '';
    $('sign-in-error').textContent = '';
    show();
  });
  $('sign-in-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = $('sign-in-email').value.trim();
    const password = $('sign-in-password').value;
    $('sign-in-error').textContent = '';
    if (!email || !password) {
      $('sign-in-error').textContent = 'Type the email and password.';
      return;
    }
    $('sign-in').disabled = true;
    try {
      if (await connect(email, password)) {
        $('sign-in-form').hidden = true;
        $('sign-in-password').value = '';
        signedIn = true;
        state = 'working';
        protectStorage();
        await show();
        await onChanged();
        syncNow();
      }
    } catch (error) {
      $('sign-in-error').textContent = SIGN_IN_PROBLEMS[error.code] ?? "Signing in didn't work. Try again.";
    }
    $('sign-in').disabled = false;
  });
  // iPhones can leave the page shifted after the keyboard closes.
  for (const id of ['sign-in-email', 'sign-in-password']) {
    $(id).addEventListener('blur', () => scrollTo(0, 0));
  }

  $('sign-out').addEventListener('click', async () => {
    const session = await store.getOnline('session');
    await store.setOnline('session', undefined);
    signedIn = false;
    state = 'working';
    clearTimeout(timer);
    if (session) signOut(session).catch(() => {});
    await show();
  });

  $('save-aside').addEventListener('click', async () => {
    const [latest] = (await store.allAside()).sort((a, b) => b.id - a.id);
    await saveFile(new File(
      [createBackup(latest.records, latest.id)],
      `up-the-leagues-old-club-${localDate(latest.id)}.json`,
      { type: 'application/json' },
    ));
  });

  store.onSaved(() => {
    if (!signedIn) return;
    show();
    later(SAVE_DELAY);
  });
  addEventListener('online', syncNow);
  // Catches up when the app is opened, and sends what's left when it's put away.
  document.addEventListener('visibilitychange', syncNow);

  $('online').hidden = false;
  await show();
  return {
    syncNow,
    catchUp,
    savedOnline: async () => signedIn && state === 'saved' && !(await store.waitingCount()),
  };
}
