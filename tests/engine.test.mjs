import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnswer } from '../js/engine/answers.js';
import { tidyName } from '../js/engine/names.js';

const question = { options: ['1', '2', '3'], answer: '2' };
const base = { questionId: 'maths-l1-001', question, chosen: '2', mode: 'match', matchId: 'm1', now: 1000 };

test('an answer records everything the engine needs later', () => {
  assert.deepEqual(createAnswer(base), {
    id: 'm1:maths-l1-001',
    questionId: 'maths-l1-001',
    answeredAt: 1000,
    chosen: '2',
    correct: true,
    usedVariant: false,
    mode: 'match',
    matchId: 'm1',
  });
});

test('a wrong option is recorded as wrong', () => {
  assert.equal(createAnswer({ ...base, chosen: '3' }).correct, false);
});

test('training answers need no match, but match answers do', () => {
  const training = createAnswer({ ...base, mode: 'training', matchId: undefined });
  assert.equal(training.matchId, null);
  assert.match(training.id, /^[0-9a-f-]{36}$/);
  assert.throws(() => createAnswer({ ...base, matchId: undefined }), /match ID/);
});

test('refuses an option that was never offered', () => {
  assert.throws(() => createAnswer({ ...base, chosen: '9' }), /not an option/);
});

test('club names are tidied, and empty or long ones refused', () => {
  assert.equal(tidyName('  Harbour   Rovers '), 'Harbour Rovers');
  assert.equal(tidyName('   '), null);
  assert.equal(tidyName('x'.repeat(24)), 'x'.repeat(24));
  assert.equal(tidyName('x'.repeat(25)), null);
});
