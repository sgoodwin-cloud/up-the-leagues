import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMatch, finishMatch, matchProgress, nextFixture, pickQuestions, questionsFor, resultFor,
} from '../js/engine/match.js';
import { localDate } from '../js/engine/dates.js';
import { scorelineFor } from '../js/theme/football.js';

const NOW = new Date(2026, 11, 23, 18).getTime();

const makeQuestions = (count, subject = 'maths', level = 1) =>
  Array.from({ length: count }, (_, i) => ({ id: `${subject}-l${level}-${i + 1}`, subject, level }));

const answer = (questionId, answeredAt, extra = {}) => ({ questionId, answeredAt, correct: true, ...extra });

test('results and scorelines match the design', () => {
  const table = Array.from({ length: 11 }, (_, score) => `${resultFor(score)} ${scorelineFor(score)}`);
  assert.deepEqual(table, [
    'defeat 0-3', 'defeat 0-3', 'defeat 0-3', 'defeat 1-3', 'defeat 1-2',
    'draw 1-1', 'draw 2-2',
    'win 2-1', 'win 3-1', 'win 4-1', 'win 5-0',
  ]);
});

test('picks 10 different questions, new ones first', () => {
  const questions = makeQuestions(13);
  const answers = questions.slice(0, 6).map((q, i) => answer(q.id, 1000 + i));
  const picked = pickQuestions(questions, answers).map((q) => q.id);
  assert.equal(new Set(picked).size, 10);
  for (const { id } of questions.slice(6)) assert.ok(picked.includes(id), `${id} is new, so should be in`);
  // The three left over are the ones seen longest ago.
  for (const { id } of questions.slice(0, 3)) assert.ok(picked.includes(id));
});

test('a question seen again counts from the latest time', () => {
  const questions = makeQuestions(11);
  const answers = questions.map((q, i) => answer(q.id, 1000 + i));
  answers.push(answer(questions[0].id, 9000));
  assert.ok(!pickQuestions(questions, answers).includes(questions[0]));
});

test('a question is dropped the day after its checkBy date', () => {
  const today = localDate(NOW);
  const questions = [
    { id: 'a', subject: 'maths', level: 1, checkBy: '2026-12-22' },
    { id: 'b', subject: 'maths', level: 1, checkBy: today },
    { id: 'c', subject: 'maths', level: 1, checkBy: null },
    { id: 'd', subject: 'maths', level: 2 },
  ];
  assert.deepEqual(questionsFor(questions, { subject: 'maths', level: 1 }, NOW).map((q) => q.id), ['b', 'c']);
});

test('fixtures follow the run, skip any short of questions, and start again', () => {
  const run = [
    { subject: 'maths', level: 1 },
    { subject: 'maths', level: 2 },
    { subject: 'maths', level: 3 },
  ];
  const questions = [...makeQuestions(10), ...makeQuestions(9, 'maths', 2), ...makeQuestions(10, 'maths', 3)];
  const next = (matches) => nextFixture(run, matches, questions, NOW)?.fixture;
  assert.equal(next([]), 0);
  assert.equal(next([{ fixture: 0, finishedAt: 5 }]), 2);
  assert.equal(next([{ fixture: 2, finishedAt: 9 }, { fixture: 0, finishedAt: 5 }]), 0);
  assert.equal(nextFixture(run, [], makeQuestions(9), NOW), null);
});

test('progress is worked out from the saved answers for that match only', () => {
  const match = createMatch({
    fixture: { subject: 'maths', level: 1, difficulty: 'easy', fixture: 0 },
    opponent: 'Old Quarry',
    questions: makeQuestions(10),
    answers: [],
    now: NOW,
  });
  const [first, second] = match.questionIds;
  const answers = [
    answer(first, 1, { matchId: match.id }),
    answer(second, 2, { matchId: match.id, correct: false }),
    answer(match.questionIds[2], 3, { matchId: 'another' }),
  ];
  const progress = matchProgress(match, answers);
  assert.deepEqual(progress.marks.slice(0, 3), [true, false, null]);
  assert.deepEqual([progress.position, progress.score, progress.complete], [2, 1, false]);

  const all = match.questionIds.map((id, i) => answer(id, i, { matchId: match.id, correct: i < 7 }));
  assert.equal(matchProgress(match, all).complete, true);
  assert.deepEqual(
    [finishMatch(match, all, NOW).score, finishMatch(match, all, NOW).finishedAt],
    [7, NOW],
  );
});
