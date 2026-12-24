import assert from 'node:assert/strict';
import test from 'node:test';
import { PROMOTION_POINTS, SURVIVAL_POINTS, leagueTable, otherResults } from '../js/engine/league.js';
import { createSeason } from '../js/engine/season.js';
import { PLAN } from '../js/season-plan.js';
import { goalsFor, opponentsIn } from '../js/theme/football.js';

const newSeason = (number, division) =>
  createSeason({ plan: PLAN, number, division, opponents: opponentsIn(division), now: 1 });
const tableFor = (season, scores) =>
  leagueTable(season, season.fixtures.map((_, index) => (index in scores ? { score: scores[index] } : null)), goalsFor);
const player = ({ rows }) => rows.find(({ isPlayer }) => isPlayer);

// 60 seasons in each of the 8 divisions.
const SEASONS = Array.from({ length: 480 }, (_, index) => newSeason(Math.floor(index / 8) + 1, (index % 8) + 1));

test('every club plays every other once', () => {
  const pairs = otherResults(newSeason(1, 1)).flat().map(({ clubs }) => clubs.join());
  assert.equal(pairs.length, 66);
  assert.equal(new Set(pairs).size, 66);
  const { rows } = tableFor(newSeason(1, 1), Array(12).fill(7));
  assert.equal(rows.length, 13);
  for (const row of rows) {
    assert.equal(row.played, 12);
    assert.equal(row.won + row.drawn + row.lost, 12);
    assert.equal(row.points, row.won * 3 + row.drawn);
  }
  assert.equal(rows.reduce((sum, { difference }) => sum + difference, 0), 0);
});

test('nobody gets more than a game ahead or behind part-way through', () => {
  for (let count = 1; count < 12; count += 1) {
    for (const row of tableFor(newSeason(2, 1), Array(count).fill(5)).rows) {
      assert.ok(Math.abs(row.played - count) <= 1);
    }
  }
});

test('the promises about points hold in every season, whoever they come against', () => {
  // Two ways to reach each total, taking the points off the best clubs or the worst.
  const ways = (target) => [[Math.floor(target / 3), target % 3]]
    .concat([[Math.floor(target / 3) - 1, (target % 3) + 3]])
    .filter(([won, drawn]) => won >= 0 && won + drawn <= 12);
  const order = { easy: 0, medium: 1, hard: 2 };
  for (const season of SEASONS) {
    for (const hardestFirst of [true, false]) {
      const fixtures = season.fixtures.map(({ difficulty }, index) => ({ index, rank: order[difficulty] }))
        .sort((a, b) => (hardestFirst ? b.rank - a.rank : a.rank - b.rank));
      const finish = (won, drawn) => {
        const scores = [];
        fixtures.forEach(({ index }, place) => { scores[index] = place < won ? 7 : place < won + drawn ? 5 : 0; });
        return player(tableFor(season, scores));
      };
      for (const [won, drawn] of ways(PROMOTION_POINTS)) assert.ok(finish(won, drawn).position <= 3);
      for (const [won, drawn] of ways(SURVIVAL_POINTS)) assert.ok(finish(won, drawn).position <= 10);
      // Beating only the easy opponents isn't enough to go up.
      if (!hardestFirst) assert.ok(finish(6, 0).position > 3);
    }
  }
});

test('hard opponents finish above medium ones, and medium above easy, on average', () => {
  const places = { easy: [], medium: [], hard: [] };
  for (const season of SEASONS) {
    for (const { club, isPlayer, position } of tableFor(season, Array(12).fill(6)).rows) {
      if (!isPlayer) places[season.fixtures[club - 1].difficulty].push(position);
    }
  }
  const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(average(places.hard) < 4);
  assert.ok(average(places.medium) > 4 && average(places.medium) < 8);
  assert.ok(average(places.easy) > 8);
});

test('beating a club takes points off it', () => {
  const season = newSeason(1, 1);
  const pointsOf = (score) => tableFor(season, [score]).rows.find(({ club }) => club === 1).points;
  assert.equal(pointsOf(0) - pointsOf(10), 3);
});

test('a table the player has seen never changes', () => {
  // If this fails, the results in finished seasons have been rewritten.
  const { rows, latest } = tableFor(newSeason(1, 1), [7, 8, 9, 10, 7, 7, 5, 6, 5, 6, 4, 0]);
  assert.deepEqual(rows.map(({ name, points }) => `${name ?? 'Player'} ${points}`), [
    'Lantern Bay 33',
    'Brackenmoor United 29',
    'Player 22',
    'Thistlewick United 17',
    'Mudlark Rovers 16',
    'Gullhaven Town 15',
    'Pebbleford Town 14',
    'Copperstone City 14',
    'Gorsebank 12',
    'Netherwick Albion 12',
    'Old Quarry 9',
    'Saltmarsh Athletic 8',
    'Foxhollow Rangers 7',
  ]);
  assert.equal(latest.length, 7);
});

test('moves compare with the match before, and an unplayed season has none', () => {
  const season = newSeason(1, 1);
  const before = new Map(tableFor(season, [10, 10]).rows.map(({ club, position }) => [club, position]));
  for (const { club, position, moved } of tableFor(season, [10, 10, 0]).rows) {
    assert.equal(moved, before.get(club) - position);
  }
  const { rows, latest } = tableFor(season, []);
  assert.deepEqual(latest, []);
  assert.ok(rows.every(({ played, moved }) => played === 0 && moved === 0));
});
