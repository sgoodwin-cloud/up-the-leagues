import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { subjectForm } from '../js/engine/form.js';
import { createMatch, finishMatch } from '../js/engine/match.js';
import {
  createSeason, levelFor, nextSeasonFrom, seasonFixtures, seasonRecords, sittingOut, unfinishedMatch,
} from '../js/engine/season.js';
import { ALL_SUBJECTS, PLAN } from '../js/season-plan.js';
import { LINE_UP, SUBJECTS, divisionName, goalsFor, opponentsIn, theDivision } from '../js/theme/football.js';

const NOW = new Date(2027, 0, 4, 18).getTime();
const DAY = 86_400_000;
const read = (file) => JSON.parse(readFileSync(new URL(`../packs/${file}`, import.meta.url), 'utf8'));
const questions = read('index.json').flatMap(({ file, group }) =>
  read(file).map((question) => ({ ...question, group })));

const seasonStatus = (seasons, matches) => seasonRecords(seasons, matches, goalsFor).at(-1) ?? null;
const count = (list, key) => list.reduce((all, item) =>
  ({ ...all, [item[key]]: (all[item[key]] ?? 0) + 1 }), {});
const newSeason = (number = 1, division = 1, now = NOW) =>
  createSeason({ plan: PLAN, number, division, opponents: opponentsIn(division), now });
const played = (season, fixture, score, extra = {}) =>
  ({ id: `${season}-${fixture}`, season, fixture, score, finishedAt: NOW + fixture, ...extra });

test('every season has the mix in the design', () => {
  for (let number = 1; number <= 40; number += 1) {
    const fixtures = seasonFixtures(PLAN, number);
    assert.equal(fixtures.length, 12);
    assert.deepEqual(count(fixtures, 'difficulty'), { easy: 6, medium: 3, hard: 3 });
    const subjects = count(fixtures, 'subject');
    for (const subject of PLAN.doubles) assert.equal(subjects[subject], 2);
    for (const subject of PLAN.singles) assert.equal(subjects[subject], 1);
    assert.equal(subjects[sittingOut(PLAN, number)], undefined);

    const blocks = [0, 4, 8].map((start) => fixtures.slice(start, start + 4));
    blocks.forEach((block, index) => {
      assert.equal(new Set(block.map(({ subject }) => subject)).size, 4, 'no subject twice in a block');
      const football = block.filter(({ subject }) => PLAN.extras.includes(subject));
      assert.deepEqual(football.map(({ difficulty }) => difficulty), [['easy', 'medium', 'hard'][index]]);
    });
    for (const subject of PLAN.doubles) {
      const own = fixtures.filter((fixture) => fixture.subject === subject);
      assert.notEqual(own[0].difficulty, own[1].difficulty);
    }
  }
});

test('the same season is the same on every device', () => {
  assert.deepEqual(newSeason(3), newSeason(3));
  assert.notDeepEqual(seasonFixtures(PLAN, 1), seasonFixtures(PLAN, 2));
});

test('over five seasons each single subject has one medium, one hard and three easy', () => {
  const all = [1, 2, 3, 4, 5].flatMap((number) => seasonFixtures(PLAN, number));
  for (const subject of PLAN.singles) {
    assert.deepEqual(count(all.filter((fixture) => fixture.subject === subject), 'difficulty'),
      { easy: 3, medium: 1, hard: 1 });
  }
});

test('the football category that sits out leads off the next season', () => {
  for (let number = 1; number <= 8; number += 1) {
    const [first] = seasonFixtures(PLAN, number + 1).slice(0, 4)
      .filter(({ subject }) => PLAN.extras.includes(subject));
    assert.equal(first.subject, sittingOut(PLAN, number));
  }
});

test('no opponent appears twice in a season, and every subject has a name and a place', () => {
  for (const division of [1, 2]) {
    assert.equal(new Set(newSeason(1, division).fixtures.map(({ opponent }) => opponent)).size, 12);
  }
  for (const subject of ALL_SUBJECTS) assert.ok(SUBJECTS[subject]);
  assert.deepEqual(LINE_UP.flat().sort(), [...ALL_SUBJECTS].sort());
});

test('points, record and promotion', () => {
  const season = newSeason();
  // Six wins, four draws and two defeats make exactly 22.
  const scores = [7, 8, 9, 10, 7, 7, 5, 6, 5, 6, 4, 0];
  const matches = scores.map((score, index) => played(1, index, score));
  const partWay = seasonStatus([season], matches.slice(0, 3));
  assert.deepEqual([partWay.points, partWay.next, partWay.over, partWay.outcome], [9, 3, false, null]);

  const up = seasonStatus([season], matches);
  assert.deepEqual(up.counts, { win: 6, draw: 4, defeat: 2 });
  assert.deepEqual([up.points, up.over, up.outcome, up.sureToGoUp], [22, true, 'up', true]);
  assert.deepEqual(nextSeasonFrom(up), { number: 2, division: 2 });

  const stay = seasonStatus([season], scores.map((_, index) => played(1, index, 5)));
  assert.deepEqual([stay.points, stay.outcome], [12, 'stay']);
  assert.deepEqual(nextSeasonFrom(stay), { number: 2, division: 1 });
});

test('winning Division 8 is the title, and there is nowhere higher to go', () => {
  const wins = Array.from({ length: 12 }, (_, index) => played(9, index, 10));
  const top = seasonStatus([newSeason(9, 8)], wins);
  assert.deepEqual([top.champions, top.outcome, top.canGoUp], [true, 'stay', false]);
  assert.deepEqual(nextSeasonFrom(top), { number: 10, division: 8 });
});

test('friendlies, old matches and second goes at a fixture earn nothing', () => {
  const status = seasonStatus([newSeason()], [
    { id: 'old', fixture: 0, score: 10, finishedAt: 1 },
    played(1, 0, 10, { friendly: true }),
    played(1, 1, 4, { id: 'first', finishedAt: 5 }),
    played(1, 1, 10, { id: 'second', finishedAt: 9 }),
  ]);
  assert.deepEqual([status.points, status.played, status.next, status.friendlyPlayed], [0, 1, 0, true]);
});

test('only an unfinished match that still matters can be carried on', () => {
  const open = (extra) => ({ id: 'open', finishedAt: null, startedAt: 1, fixture: 0, ...extra });
  const status = seasonStatus([newSeason()], [played(1, 0, 7)]);
  assert.equal(unfinishedMatch([open({ season: 1 })], status), undefined);
  assert.ok(unfinishedMatch([open({ season: 1, fixture: 1 })], status));
  assert.ok(unfinishedMatch([open({ season: 1, friendly: true })], status));
  assert.ok(unfinishedMatch([open({})], null), 'a match from before there were seasons');
});

test('levels follow the division, drop when struggling and never run out', () => {
  const pool = [1, 2, 3].flatMap((level) => Array.from({ length: 10 }, (_, index) =>
    ({ id: `${level}-${index}`, subject: 'maths', level })));
  const level = (difficulty, division, struggling = false) =>
    levelFor({ subject: 'maths', difficulty, division, struggling }, pool, NOW);
  assert.deepEqual(['easy', 'medium', 'hard'].map((difficulty) => level(difficulty, 1)), [1, 2, 3]);
  assert.deepEqual(['easy', 'medium', 'hard'].map((difficulty) => level(difficulty, 1, true)), [1, 1, 2]);
  assert.equal(level('medium', 2), 3);
  assert.equal(level('hard', 2), 3, 'Level 4 is missing, so the nearest below is used');
  assert.equal(levelFor({ subject: 'maths', difficulty: 'easy', division: 1 }, pool.slice(10), NOW), 2);
  assert.equal(levelFor({ subject: 'art', difficulty: 'easy', division: 1 }, pool, NOW), null);
});

const allLost = (number) => Array.from({ length: 12 }, (_, index) => played(number, index, 0));
const allWon = (number) => Array.from({ length: 12 }, (_, index) => played(number, index, 10));

test('the bottom three go down, except from the lowest division', () => {
  const down = seasonStatus([newSeason(2, 2)], allLost(2));
  assert.deepEqual([down.position, down.outcome], [13, 'down']);
  assert.deepEqual(nextSeasonFrom(down), { number: 3, division: 1 });
  const lowest = seasonStatus([newSeason(2, 1)], allLost(2));
  assert.deepEqual([lowest.position, lowest.outcome], [13, 'stay']);
});

test('a season started before there was relegation ends without it', () => {
  const { relegation, ...old } = newSeason(2, 2);
  assert.equal(relegation, true);
  const status = seasonStatus([old], allLost(2));
  assert.deepEqual([status.outcome, status.canGoDown], ['stay', false]);
});

test('a finished season keeps what really happened, whatever the table says', () => {
  const records = (division) => seasonRecords([newSeason(2, division), newSeason(1)], allWon(1), goalsFor);
  assert.deepEqual(records(2).map(({ outcome }) => outcome), ['up', null]);
  assert.deepEqual(records(1).map(({ outcome }) => outcome), ['stay', null]);
});

test('every division has a name that reads well in a sentence', () => {
  const names = Array.from({ length: 8 }, (_, index) => divisionName(index + 1));
  assert.equal(new Set(names).size, 8);
  assert.deepEqual([names[0], names[7]], ['County League', 'Premier Division']);
  assert.deepEqual([theDivision(1), theDivision(6)], ['the County League', 'League One']);
});

function form(marks, { difficulty = 'easy', since = 0, mode = 'match' } = {}) {
  return subjectForm({
    subjects: ['maths', 'art'],
    questions: [{ id: 'q', subject: 'maths' }],
    matches: mode === 'match' ? [{ id: 'm', difficulty }] : [],
    answers: marks.map((correct, index) => ({ questionId: 'q', matchId: 'm', answeredAt: index + 1, correct })),
    since,
  });
}
const marks = (right, wrong) => [...Array(right).fill(true), ...Array(wrong).fill(false)];

test('ratings follow the difficulty and stay between 1 and 99', () => {
  assert.equal(form([]).get('maths').rating, 50);
  assert.equal(form(marks(7, 3)).get('maths').rating, 54);
  assert.equal(form(marks(7, 3), { difficulty: 'hard' }).get('maths').rating, 68);
  assert.equal(form(marks(2, 0), { mode: 'training' }).get('maths').rating, 52);
  assert.equal(form(marks(40, 0), { difficulty: 'hard' }).get('maths').rating, 99);
  assert.equal(form(marks(0, 80)).get('maths').rating, 1);
  assert.equal(form(marks(7, 3)).get('art').rating, 50);
  assert.equal(form(marks(5, 0), { since: 4 }).get('maths').rating, 52, 'earlier answers are left out');
});

test('a struggling subject is spotted after 10 answers and recovers on new ones', () => {
  const struggling = (list) => form(list).get('maths').struggling;
  assert.equal(struggling(marks(0, 9)), false);
  assert.equal(struggling(marks(4, 6)), true);
  assert.equal(struggling(marks(5, 5)), false);
  const down = marks(4, 6);
  assert.equal(struggling([...down, ...marks(9, 0)]), true);
  assert.equal(struggling([...down, ...marks(6, 4)]), true);
  assert.equal(struggling([...down, ...marks(7, 3)]), false);
});

// Plays seasons with the real questions. skill is the share of answers got right.
function career(skill, seasonsToPlay) {
  // A small fixed generator, so a failure can be repeated.
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const seasons = [];
  const matches = [];
  const answers = [];
  const results = [];
  let now = NOW;
  while (results.length < seasonsToPlay) {
    let status = seasonStatus(seasons, matches);
    if (!status || status.over) {
      if (status) results.push(status);
      const { number, division } = nextSeasonFrom(status);
      seasons.push(newSeason(number, division, now));
      status = seasonStatus(seasons, matches);
    }
    const { opponent, ...fixture } = status.season.fixtures[status.next];
    const { struggling } = subjectForm({
      subjects: ALL_SUBJECTS, questions, matches, answers, since: seasons[0].startedAt,
    }).get(fixture.subject);
    const level = levelFor({ ...fixture, division: status.season.division, struggling }, questions, now);
    const match = createMatch({
      fixture: { ...fixture, level, fixture: status.next, season: status.season.number },
      opponent, questions, answers, now, random,
    });
    assert.equal(new Set(match.questionIds).size, 10);
    for (const questionId of match.questionIds) {
      answers.push({ questionId, matchId: match.id, answeredAt: now, correct: random() < skill });
    }
    matches.push(finishMatch(match, answers, now));
    now += DAY;
  }
  return { results, answers };
}

test('a strong player goes up, and never sees a right answer twice in two seasons', () => {
  const { results, answers } = career(1, 2);
  assert.deepEqual(results.map(({ season, outcome }) => [season.division, outcome]), [[1, 'up'], [2, 'up']]);
  const season1 = answers.filter(({ answeredAt }) => answeredAt < NOW + 12 * DAY);
  assert.equal(new Set(season1.map(({ questionId }) => questionId)).size, 120);
});

test('a weak player stays down and can always play on', () => {
  const { results } = career(0.3, 4);
  assert.deepEqual(results.map(({ season, outcome }) => [season.division, outcome]),
    [[1, 'stay'], [1, 'stay'], [1, 'stay'], [1, 'stay']]);
});
