// Turns everything saved into one file, and merges a file back in.
import { addDays, localDate } from './dates.js';

const APP = 'up-the-leagues';
const FORMAT = 1;
const REMIND_AFTER = 7;

// Only means something on the device it was saved on, so it stays out of backups.
export const LAST_BACKUP = 'last-backup';

export function createBackup({ answers, matches, settings }, now = Date.now()) {
  return JSON.stringify({
    app: APP,
    format: FORMAT,
    savedAt: now,
    answers,
    matches,
    settings: settings.filter(({ key }) => key !== LAST_BACKUP),
  });
}

const isText = (value) => typeof value === 'string' && value !== '';
const isTime = Number.isFinite;

const isAnswer = (answer) =>
  isText(answer?.id) && isText(answer.questionId) && isTime(answer.answeredAt) &&
  typeof answer.correct === 'boolean' && isText(answer.matchId) &&
  ['match', 'training'].includes(answer.mode);

const isMatch = (match) =>
  isText(match?.id) && isText(match.subject) && isText(match.difficulty) && isText(match.opponent) &&
  Number.isInteger(match.fixture) && isTime(match.startedAt) && isTime(match.updatedAt) &&
  Array.isArray(match.questionIds) && match.questionIds.every(isText) &&
  (match.finishedAt === null || (isTime(match.finishedAt) && Number.isInteger(match.score)));

const isSetting = (setting) =>
  isText(setting?.key) && isTime(setting.updatedAt) &&
  (setting.key !== 'club-name' || isText(setting.value));

// Returns the saved records. Throws an error whose code is 'newer' or 'unreadable'.
export function readBackup(text) {
  const refuse = (code) => Object.assign(new Error(`Backup is ${code}`), { code });
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw refuse('unreadable');
  }
  if (backup?.app !== APP) throw refuse('unreadable');
  if (backup.format > FORMAT) throw refuse('newer');
  const { answers, matches, settings } = backup;
  const all = (list, check) => Array.isArray(list) && list.every(check);
  if (!all(answers, isAnswer) || !all(matches, isMatch) || !all(settings, isSetting)) {
    throw refuse('unreadable');
  }
  return { answers, matches, settings: settings.filter(({ key }) => key !== LAST_BACKUP) };
}

// The records to save so that nothing on the device is lost. A finished match
// beats an unfinished one, and otherwise the latest edit wins.
export function mergeBackup(current, incoming) {
  const missingOrBeaten = (key, beats) => {
    const mine = new Map(current[key].map((record) => [record.id ?? record.key, record]));
    return incoming[key].filter((record) => {
      const existing = mine.get(record.id ?? record.key);
      return !existing || beats(record, existing);
    });
  };
  return {
    answers: missingOrBeaten('answers', () => false),
    matches: missingOrBeaten('matches', (theirs, mine) =>
      Boolean(theirs.finishedAt) === Boolean(mine.finishedAt)
        ? theirs.updatedAt > mine.updatedAt
        : Boolean(theirs.finishedAt)),
    settings: missingOrBeaten('settings', (theirs, mine) => theirs.updatedAt > mine.updatedAt),
  };
}

// True once there are answers at least a week old that aren't in a backup.
export function backupDue(answers, lastBackup, now) {
  const unsaved = answers.map(({ answeredAt }) => answeredAt).filter((time) => time > (lastBackup ?? 0));
  if (!unsaved.length) return false;
  const oldest = unsaved.reduce((a, b) => Math.min(a, b));
  return addDays(localDate(oldest), REMIND_AFTER) <= localDate(now);
}
