// The league table: the other clubs' results and everyone's position. Nothing here
// is saved. It is all worked out from the season and the player's finished matches,
// so every device shows the same table.
import { seededRandom, shuffle } from './pick.js';

export const POINTS = { win: 3, draw: 1, defeat: 0 };
// Always enough to go up, whatever the other clubs do.
export const PROMOTION_POINTS = 22;
// Always enough to avoid going down.
export const SURVIVAL_POINTS = 13;
export const PLACES_UP = 3;
export const PLACES_DOWN = 3;

const PLAYER = 0;
// How strong the opponents at each difficulty are. Two of the hard ones run away
// with it a little, so the race for third stays close.
const STRENGTHS = { easy: [0.7], medium: [1.7], hard: [3.5, 3.5, 2] };
// Each club gets a few chances to score in a match, and stronger clubs take more.
const CHANCES = 5;
const CHANCE = 0.23;
const EDGE = 0.07;

// Every club plays every other once. Club 0 is the player's and club n is the
// opponent in fixture n. In round r, the pairs are the clubs whose numbers add up
// to r (or to r plus the number of clubs), so the player meets club r in round r.
function roundPairs(round, clubs) {
  const pairs = [];
  for (let a = 1; a < clubs; a += 1) {
    const b = (round - a + clubs) % clubs;
    if (a < b) pairs.push([a, b]);
  }
  return pairs;
}

// The matches between other clubs that come in with each of the player's own.
// The player sits out round 0, so its matches are shared out over the season.
function schedule(clubs) {
  const steps = Array.from({ length: clubs - 1 }, (_, index) => roundPairs(index + 1, clubs));
  roundPairs(0, clubs).forEach((pair, index) => steps[index * 2 + 1].push(pair));
  return steps;
}

function playAll(steps, strengths, random) {
  const goals = (own, other) => {
    const chance = CHANCE + EDGE * (strengths[own] - strengths[other]);
    let scored = 0;
    for (let i = 0; i < CHANCES; i += 1) if (random() < chance) scored += 1;
    return scored;
  };
  return steps.map((pairs) => pairs.map(([a, b]) =>
    ({ clubs: [a, b], goals: [goals(a, b), goals(b, a)] })));
}

const pointsFor = (own, other) =>
  own > other ? POINTS.win : own === other ? POINTS.draw : POINTS.defeat;

// Keeps the promises behind PROMOTION_POINTS and SURVIVAL_POINTS. Even if they all
// beat the player, at most two other clubs can reach the first, and at least three
// must finish below the second. Both races also have to be close, so neither going
// up nor staying up is a gift, and no easy opponent is in the best three before
// playing the player.
function isFair(steps, fixtures) {
  const points = Array(fixtures.length + 1).fill(0);
  for (const { clubs: [a, b], goals: [x, y] } of steps.flat()) {
    points[a] += pointsFor(x, y);
    points[b] += pointsFor(y, x);
  }
  const totals = points.slice(1).sort((a, b) => b - a);
  const closeBelow = (total, target) => {
    const most = target - 1 - POINTS.win;
    return total === most || total === most - 1;
  };
  const third = totals[PLACES_UP - 1];
  return closeBelow(third, PROMOTION_POINTS) && closeBelow(totals.at(-PLACES_DOWN), SURVIVAL_POINTS) &&
    fixtures.every(({ difficulty }, index) => difficulty !== 'easy' || points[index + 1] < third);
}

// The other clubs' results for a season, in steps that match the player's fixtures.
// Changing how these are made would rewrite tables the player has already seen.
export function otherResults({ number, division, fixtures }) {
  const random = seededRandom(number * 100 + division);
  const met = { easy: 0, medium: 0, hard: 0 };
  const pool = { ...STRENGTHS, hard: shuffle(STRENGTHS.hard, random) };
  const strengths = [0, ...fixtures.map(({ difficulty }) => {
    const list = pool[difficulty];
    met[difficulty] += 1;
    return list[(met[difficulty] - 1) % list.length];
  })];
  const steps = schedule(strengths.length);
  let played;
  do played = playAll(steps, strengths, random); while (!isFair(played, fixtures));
  return played;
}

function tableAfter(season, played) {
  const rows = [null, ...season.fixtures.map(({ opponent }) => opponent)].map((name, club) => ({
    club, name, isPlayer: club === PLAYER,
    played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, difference: 0, points: 0,
  }));
  const add = (row, own, other) => {
    row.played += 1;
    row[own > other ? 'won' : own === other ? 'drawn' : 'lost'] += 1;
    row.scored += own;
    row.conceded += other;
    row.difference = row.scored - row.conceded;
    row.points += pointsFor(own, other);
  };
  for (const { clubs: [a, b], goals: [x, y] } of played) {
    add(rows[a], x, y);
    add(rows[b], y, x);
  }
  // Level on everything goes the player's way.
  return rows
    .sort((a, b) => b.points - a.points || b.difference - a.difference || b.scored - a.scored ||
      a.club - b.club)
    .map((row, index) => ({ ...row, position: index + 1 }));
}

// results holds the player's finished match for each fixture, or null. goalsFor turns
// a match score into goals for and against. Returns the table, with how many places
// each club moved in the latest step, and that step's scores.
export function leagueTable(season, results, goalsFor) {
  const others = otherResults(season);
  const steps = results.flatMap((match, index) => match
    ? [[{ clubs: [PLAYER, index + 1], goals: goalsFor(match.score) }, ...others[index]]]
    : []);
  const rows = tableAfter(season, steps.flat());
  const before = new Map(tableAfter(season, steps.slice(0, -1).flat())
    .map(({ club, position }) => [club, position]));
  const names = new Map(rows.map(({ club, name }) => [club, name]));
  return {
    rows: rows.map((row) => ({ ...row, moved: steps.length > 1 ? before.get(row.club) - row.position : 0 })),
    latest: (steps.at(-1) ?? []).map(({ clubs, goals }) => ({ names: clubs.map((club) => names.get(club)), goals })),
  };
}
