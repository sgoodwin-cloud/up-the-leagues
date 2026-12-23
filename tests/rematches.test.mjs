import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays } from '../js/engine/dates.js';
import { createMatch, pickQuestions } from '../js/engine/match.js';
import { createTraining, rematchStates, trainingStatus } from '../js/engine/rematches.js';

// Local times in December 2026.
const at = (day, hour = 18) => new Date(2026, 11, day, hour).getTime();
const answer = (questionId, when, correct, extra = {}) =>
  ({ questionId, answeredAt: when, correct, mode: 'match', matchId: `m${when}`, ...extra });
const stateOf = (...answers) => rematchStates(answers).get('q');

const make = (count, { subject = 'premier-league', group = 'football', level = 1 } = {}) =>
  Array.from({ length: count }, (_, i) => ({ id: `${subject}-${level}-${i}`, subject, group, level }));

test('adding days works across months, years and clock changes', () => {
  assert.equal(addDays('2026-12-23', 14), '2027-01-06');
  assert.equal(addDays('2028-02-28', 2), '2028-03-01');
  assert.equal(addDays('2027-03-27', 2), '2027-03-29');
});

test('right first time never joins the queue', () => {
  assert.equal(stateOf(answer('q', at(1), true)), undefined);
});

test('wrong, right after 2 days, right after 14 more: mastered', () => {
  const wrong = answer('q', at(1), false);
  const first = answer('q', at(3), true);
  assert.deepEqual(stateOf(wrong), { stage: 'first', due: '2026-12-03' });
  assert.deepEqual(stateOf(wrong, first), { stage: 'final', due: '2026-12-17' });
  assert.deepEqual(stateOf(wrong, first, answer('q', at(17), true)), { stage: 'mastered' });
});

test('gaps count dates, not hours', () => {
  const late = answer('q', at(1, 21), false);
  assert.equal(stateOf(late, answer('q', at(3, 7), true)).stage, 'final');
});

test('a right answer before the due date changes nothing', () => {
  assert.deepEqual(stateOf(answer('q', at(1), false), answer('q', at(2), true)), { stage: 'first', due: '2026-12-03' });
});

test('wrong at any stage goes back to the start', () => {
  const history = [answer('q', at(1), false), answer('q', at(3), true)];
  assert.deepEqual(stateOf(...history, answer('q', at(17), false)), { stage: 'first', due: '2026-12-19' });
  const mastered = [...history, answer('q', at(17), true)];
  assert.deepEqual(stateOf(...mastered, answer('q', at(20), false)), { stage: 'first', due: '2026-12-22' });
});

test('the order answers are loaded in makes no difference', () => {
  assert.equal(stateOf(answer('q', at(3), true), answer('q', at(1), false)).stage, 'final');
});

const fixture = { subject: 'premier-league', level: 1, difficulty: 'easy', fixture: 0 };

test('a match takes the 3 longest-overdue rematches from its own group', () => {
  const easy = make(13);
  const hard = make(5, { level: 3 });
  const maths = make(2, { subject: 'maths', group: 'school' });
  const answers = [
    ...maths.map((q) => answer(q.id, at(1), false)),
    ...hard.map((q, i) => answer(q.id, at(2 + i), false)),
  ];
  const match = createMatch({ fixture, questions: [...easy, ...hard, ...maths], answers, now: at(20) });
  assert.deepEqual(match.rematchIds.toSorted(), hard.slice(0, 3).map((q) => q.id));
  assert.equal(new Set(match.questionIds).size, 10);
  assert.equal(match.questionIds.filter((id) => id.startsWith('premier-league-1')).length, 7);
});

test('nothing is a rematch before it is due', () => {
  const questions = make(13);
  const match = createMatch({ fixture, questions, answers: [answer(questions[0].id, at(5), false)], now: at(6) });
  assert.deepEqual(match.rematchIds, []);
  assert.ok(!match.questionIds.includes(questions[0].id));
});

test('waiting questions fill in only when there are too few others', () => {
  const questions = make(12);
  const answers = questions.slice(0, 5).map((q, i) => answer(q.id, at(1 + i), false));
  const picked = pickQuestions(questions, answers).map((q) => q.id);
  assert.equal(picked.length, 10);
  for (const { id } of questions.slice(5)) assert.ok(picked.includes(id));
  // The two left out are the ones due soonest.
  assert.ok(!picked.includes(questions[0].id) && !picked.includes(questions[1].id));
});

test('only the final check uses the variant', () => {
  const questions = make(13).map((q) => ({ ...q, variant: {} }));
  const { id } = questions[0];
  const wrong = answer(id, at(1), false);
  const create = (answers, now) => createMatch({ fixture, questions, answers, now });
  assert.deepEqual(create([wrong], at(3)).variantIds, []);
  assert.deepEqual(create([wrong, answer(id, at(3), true)], at(17)).variantIds, [id]);
});

test('training takes up to 10 due rematches a day, longest overdue first', () => {
  const questions = make(14);
  const answers = questions.map((q, i) => answer(q.id, at(1 + i), false));
  const now = at(20);
  const training = createTraining({ questions, answers, now });
  assert.deepEqual(training.questionIds, questions.slice(0, 10).map((q) => q.id));

  const done = training.questionIds.map((id) => answer(id, now, true, { mode: 'training' }));
  // Leaving after 4 keeps the other 6 for later the same day.
  const status = (extra, when = now) => trainingStatus({ questions, answers: [...answers, ...extra], now: when });
  assert.equal(status(done.slice(0, 4)).left, 6);
  assert.deepEqual([status(done).left, status(done).due.length], [0, 4]);
  assert.equal(status(done, at(21)).left, 4);
});

test('training leaves out questions in an unfinished match, and any out of date', () => {
  const questions = make(3);
  questions[1].checkBy = '2026-12-10';
  const answers = questions.map((q) => answer(q.id, at(1), false));
  const { due } = trainingStatus({ questions, answers, busyIds: [questions[0].id], now: at(20) });
  assert.deepEqual(due.map((q) => q.id), [questions[2].id]);
});
