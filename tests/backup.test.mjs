import assert from 'node:assert/strict';
import test from 'node:test';
import { backupDue, createBackup, mergeBackup, readBackup } from '../js/engine/backup.js';

const answer = (id, extra = {}) =>
  ({ id, questionId: 'maths-l1-001', answeredAt: 5, correct: true, mode: 'match', matchId: 'm', ...extra });
const match = (id, extra = {}) => ({
  id, subject: 'maths', difficulty: 'easy', opponent: 'Old Quarry', fixture: 0,
  startedAt: 1, updatedAt: 1, finishedAt: null, score: null, questionIds: ['maths-l1-001'], ...extra,
});
const name = (value, updatedAt) => ({ key: 'club-name', value, updatedAt });
const season = (number, extra = {}) => ({
  id: `season-${number}`, number, division: 1, startedAt: 5,
  fixtures: [{ subject: 'maths', difficulty: 'easy', opponent: 'Old Quarry' }], ...extra,
});
const empty = { answers: [], matches: [], seasons: [], settings: [] };

test('a backup reads back the same, without this device\'s own notes', () => {
  const records = { answers: [answer('a')], matches: [match('m', { season: 1 })], seasons: [season(1)], settings: [name('Harbour Rovers', 1)] };
  const withNote = { ...records, settings: [...records.settings, { key: 'last-backup', value: 9, updatedAt: 9 }] };
  assert.deepEqual(readBackup(createBackup(withNote)), records);
});

test('refuses files that are not a complete backup', () => {
  const code = (text) => {
    try { readBackup(text); } catch (error) { return error.code; }
    return 'accepted';
  };
  const change = (extra) => JSON.stringify({ ...JSON.parse(createBackup(empty)), ...extra });
  assert.equal(code(change({})), 'accepted');
  assert.equal(code('not a backup'), 'unreadable');
  assert.equal(code('null'), 'unreadable');
  assert.equal(code('{"app":"another-app"}'), 'unreadable');
  assert.equal(code(change({ answers: undefined })), 'unreadable');
  assert.equal(code(change({ answers: [answer('a'), { id: 'b' }] })), 'unreadable');
  assert.equal(code(change({ matches: [match('m', { questionIds: null })] })), 'unreadable');
  assert.equal(code(change({ settings: [name(7, 1)] })), 'unreadable');
  assert.equal(code(change({ seasons: [season(1, { fixtures: [] })] })), 'unreadable');
  assert.equal(code(change({ format: 3 })), 'newer');
});

test('a backup from before there were seasons still loads', () => {
  const { seasons, ...old } = JSON.parse(createBackup({ ...empty, answers: [answer('a')], matches: [match('m')] }));
  const records = readBackup(JSON.stringify({ ...old, format: 1 }));
  assert.deepEqual(records, { ...empty, answers: [answer('a')], matches: [match('m')] });
});

test('the first start of a season wins', () => {
  const merge = (mine, theirs) =>
    mergeBackup({ ...empty, seasons: [mine] }, { ...empty, seasons: [theirs] }).seasons.length;
  assert.equal(merge(season(1), season(1, { startedAt: 4 })), 1);
  assert.equal(merge(season(1), season(1)), 0);
  assert.equal(merge(season(1), season(2)), 1);
});

test('merging adds what is missing and keeps what is here', () => {
  const mine = { ...empty, answers: [answer('a'), answer('b')] };
  const theirs = { ...empty, answers: [answer('b', { correct: false }), answer('c')] };
  assert.deepEqual(mergeBackup(mine, theirs).answers.map(({ id }) => id), ['c']);
});

test('a finished match beats an unfinished one, whichever is newer', () => {
  const done = match('m', { finishedAt: 5, score: 7, updatedAt: 5 });
  const open = match('m', { updatedAt: 9 });
  assert.equal(mergeBackup({ ...empty, matches: [open] }, { ...empty, matches: [done] }).matches.length, 1);
  assert.equal(mergeBackup({ ...empty, matches: [done] }, { ...empty, matches: [open] }).matches.length, 0);
});

test('the latest club name wins', () => {
  const merge = (mine, theirs) =>
    mergeBackup({ ...empty, settings: [mine] }, { ...empty, settings: [theirs] }).settings.length;
  assert.equal(merge(name('Old', 1), name('New', 2)), 1);
  assert.equal(merge(name('New', 2), name('Old', 1)), 0);
  assert.equal(merge(name('Same', 1), name('Same', 1)), 0);
});

test('reminds after a week of answers without a backup', () => {
  const at = (day) => new Date(2026, 11, day, 18).getTime();
  const played = [answer('a', { answeredAt: at(1) }), answer('b', { answeredAt: at(10) })];
  assert.equal(backupDue([], undefined, at(20)), false);
  assert.equal(backupDue(played, undefined, at(7)), false);
  assert.equal(backupDue(played, undefined, at(8)), true);
  assert.equal(backupDue(played, at(5), at(16)), false);
  assert.equal(backupDue(played, at(5), at(17)), true);
  assert.equal(backupDue(played, at(11), at(30)), false);
});
