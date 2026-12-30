// The buttons for saving a backup file and loading one.
import { LAST_BACKUP, backupDue, createBackup, readBackup } from './engine/backup.js';
import { localDate } from './engine/dates.js';
import { isAppleTouch } from './install.js';

const $ = (id) => document.getElementById(id);

const MAX_SIZE = 50 * 1024 * 1024;
const PROBLEMS = {
  unreadable: "That file isn't an Up the Leagues backup, or it's damaged. Nothing has changed.",
  newer: 'That backup is from a newer version of the app. Update this one first, then try again.',
};

// Returns false if the player changed their mind.
export async function handOver(file) {
  // Home Screen apps on iPhones can't download files, but they can share them.
  if (isAppleTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      throw error;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  return true;
}

// onLoaded runs after a backup has been merged in. savedOnline says whether
// there's a full copy online, which makes the weekly reminder unnecessary.
export function startBackup({ store, onLoaded, savedOnline = async () => false }) {
  async function refresh() {
    const due = backupDue(await store.allAnswers(), await store.getSetting(LAST_BACKUP), Date.now());
    $('backup-due').hidden = !due || (await savedOnline());
  }

  async function save() {
    const now = Date.now();
    const file = new File(
      [createBackup(await store.allRecords(), now)],
      `up-the-leagues-backup-${localDate(now)}.json`,
      { type: 'application/json' },
    );
    if (!(await handOver(file))) return '';
    await store.setSetting(LAST_BACKUP, now);
    await refresh();
    return 'Backup saved. Keep the file somewhere safe.';
  }

  async function load(file) {
    if (file.size > MAX_SIZE) return PROBLEMS.unreadable;
    let backup;
    try {
      backup = readBackup(await file.text());
    } catch (error) {
      return PROBLEMS[error.code] ?? PROBLEMS.unreadable;
    }
    const added = await store.mergeRecords(backup);
    await onLoaded();
    await refresh();
    return added.answers
      ? `Backup loaded. ${added.answers} new ${added.answers === 1 ? 'answer' : 'answers'} added.`
      : 'Backup loaded. There were no new answers in it.';
  }

  async function run(button, task, problem) {
    button.disabled = true;
    $('backup-status').textContent = '';
    try {
      $('backup-status').textContent = await task();
    } catch {
      $('backup-status').textContent = problem;
    }
    button.disabled = false;
  }

  $('save-backup').addEventListener('click', () =>
    run($('save-backup'), save, "The backup didn't save. Try again."));
  $('load-backup').addEventListener('click', () => $('backup-file').click());
  $('backup-file').addEventListener('change', async () => {
    const [file] = $('backup-file').files;
    if (!file) return;
    await run($('load-backup'), () => load(file), "The backup didn't load. Nothing has changed.");
    // Lets the same file be chosen again.
    $('backup-file').value = '';
  });

  return { refresh };
}
