import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createMatch, finishMatch, nextFixture } from '../js/engine/match.js';
import { FRIENDLIES } from '../js/friendlies.js';
import { SUBJECTS } from '../js/theme/football.js';

const NOW = new Date(2026, 11, 24, 18).getTime();
const read = (file) => JSON.parse(readFileSync(new URL(`../packs/${file}`, import.meta.url), 'utf8'));
const questions = read('index.json').flatMap(({ file, group }) =>
  read(file).map((question) => ({ ...question, group })));

test('the first six friendlies keep their places, as saved matches rely on them', () => {
  assert.deepEqual(FRIENDLIES.slice(0, 6).map(({ subject, level }) => `${subject} ${level}`), [
    'maths 1', 'premier-league 1', 'maths 2', 'premier-league 2', 'maths 3', 'premier-league 3',
  ]);
});

test('a full run plays every friendly and never repeats a right answer', () => {
  const matches = [];
  const answers = [];
  for (let number = 0; number < FRIENDLIES.length; number += 1) {
    const now = NOW + number * 60_000;
    const fixture = nextFixture(FRIENDLIES, matches, questions, now);
    assert.equal(fixture.fixture, number);
    assert.ok(SUBJECTS[fixture.subject], `${fixture.subject} has no name`);
    const match = createMatch({ fixture, opponent: 'Old Quarry', questions, answers, now });
    for (const questionId of match.questionIds) {
      answers.push({ questionId, matchId: match.id, answeredAt: now, correct: true });
    }
    matches.push(finishMatch(match, answers, now));
  }
  assert.equal(new Set(answers.map(({ questionId }) => questionId)).size, FRIENDLIES.length * 10);
});
