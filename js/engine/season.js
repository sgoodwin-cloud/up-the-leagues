// The rules of a season: fixtures, points and promotion. Which subjects play
// comes from a plan, so another version of the app could use its own.
import {
  PLACES_DOWN, PLACES_UP, POINTS, PROMOTION_POINTS, SURVIVAL_POINTS, leagueTable,
} from './league.js';
import { MATCH_LENGTH, questionsFor, resultFor } from './match.js';
import { seededRandom, shuffle } from './pick.js';

// Division 1 is the lowest. The theme gives them their names.
export const TOP_DIVISION = 8;

const DIFFICULTIES = ['easy', 'medium', 'hard'];
// Three blocks of four matches: three from the main subjects and one extra.
const BLOCKS = [
  { main: ['easy', 'medium', 'hard'], extra: 'easy' },
  { main: ['easy', 'easy', 'hard'], extra: 'medium' },
  { main: ['easy', 'easy', 'medium'], extra: 'hard' },
];

const wrap = (list, index) => list[((index % list.length) + list.length) % list.length];

// The main subjects' matches. Each double subject plays one easy match and one
// harder one, and the two swap medium and hard every season. Each single
// subject goes medium, hard, then easy three times over five seasons.
function mainMatches({ doubles, singles }, number) {
  const turn = number - 1;
  const medium = wrap(singles, 1 - turn);
  const hard = wrap(singles, 2 - turn);
  return [
    ...doubles.map((subject) => ({ subject, difficulty: 'easy' })),
    ...doubles.map((subject, index) => ({ subject, difficulty: (turn + index) % 2 ? 'hard' : 'medium' })),
    ...singles.map((subject) => ({
      subject,
      difficulty: subject === medium ? 'medium' : subject === hard ? 'hard' : 'easy',
    })),
  ];
}

// Three of the extras play each season. The fourth sits out, then leads off the next.
const extraFor = ({ extras }, number, place) => wrap(extras, place - (number - 1));
export const sittingOut = (plan, number) => extraFor(plan, number, BLOCKS.length);

// Deals the matches into blocks, or returns null if a subject lands in one twice.
function deal(matches, random) {
  const waiting = shuffle(matches, random);
  const blocks = BLOCKS.map(({ main }) => main.map((difficulty) => {
    const index = waiting.findIndex((match) => match.difficulty === difficulty);
    return waiting.splice(index, 1)[0];
  }));
  const fair = blocks.every((block) => new Set(block.map(({ subject }) => subject)).size === block.length);
  return fair ? blocks : null;
}

// The same season number always gives the same list, so two devices agree.
export function seasonFixtures(plan, number) {
  const random = seededRandom(number);
  const matches = mainMatches(plan, number);
  let blocks = null;
  while (!blocks) blocks = deal(matches, random);
  return blocks.flatMap((block, index) => shuffle([
    ...block,
    { subject: extraFor(plan, number, index), difficulty: BLOCKS[index].extra },
  ], random));
}

// opponents lists the clubs to face at each difficulty.
export function createSeason({ plan, number, division, opponents, now = Date.now() }) {
  const met = { easy: 0, medium: 0, hard: 0 };
  return {
    id: `season-${number}`,
    number,
    division,
    fixtures: seasonFixtures(plan, number).map((fixture) => {
      const clubs = opponents[fixture.difficulty];
      const opponent = clubs[met[fixture.difficulty] % clubs.length];
      met[fixture.difficulty] += 1;
      return { ...fixture, opponent };
    }),
    // Seasons started before there was relegation don't have this, and end without it.
    relegation: division > 1,
    startedAt: now,
  };
}

// Where one season has got to. goalsFor turns a match score into goals.
function seasonRecord(season, matches, goalsFor) {
  const own = matches.filter((match) => match.season === season.number);
  const played = own.filter((match) => match.finishedAt && !match.friendly)
    .sort((a, b) => a.finishedAt - b.finishedAt);
  // If two devices played the same fixture, the first one finished counts.
  const results = season.fixtures.map((_, index) => played.find(({ fixture }) => fixture === index) ?? null);
  const counts = { win: 0, draw: 0, defeat: 0 };
  for (const match of results) if (match) counts[resultFor(match.score)] += 1;
  const points = counts.win * POINTS.win + counts.draw * POINTS.draw;
  const next = results.indexOf(null);
  const over = next === -1;

  const table = leagueTable(season, results, goalsFor);
  const { position } = table.rows.find(({ isPlayer }) => isPlayer);
  const canGoUp = season.division < TOP_DIVISION;
  const canGoDown = Boolean(season.relegation);
  const zone = (place) => {
    if (canGoUp && place <= PLACES_UP) return 'up';
    return canGoDown && place > table.rows.length - PLACES_DOWN ? 'down' : 'stay';
  };
  return {
    season,
    results,
    counts,
    points,
    played: results.filter(Boolean).length,
    next: over ? null : next,
    over,
    table: { ...table, rows: table.rows.map((row) => ({ ...row, zone: zone(row.position) })) },
    position,
    canGoUp,
    canGoDown,
    sureToGoUp: canGoUp && points >= PROMOTION_POINTS,
    sureToStay: points >= SURVIVAL_POINTS,
    champions: over && position === 1,
    // 'up', 'down' or 'stay' once the season is over.
    outcome: over ? zone(position) : null,
    friendlyPlayed: own.some((match) => match.friendly),
  };
}

// Every season so far, oldest first.
export function seasonRecords(seasons, matches, goalsFor) {
  return seasons.toSorted((a, b) => a.number - b.number).map((season, index, all) => {
    const record = seasonRecord(season, matches, goalsFor);
    const after = all[index + 1];
    if (!after) return record;
    // The next season shows what really happened. Before there was a table, going up
    // took PROMOTION_POINTS, so a top-three finish wasn't always enough.
    const change = after.division - season.division;
    return { ...record, outcome: change > 0 ? 'up' : change < 0 ? 'down' : 'stay' };
  });
}

export function nextSeasonFrom(status) {
  if (!status) return { number: 1, division: 1 };
  const { season: { number, division }, outcome } = status;
  return { number: number + 1, division: division + ({ up: 1, down: -1 }[outcome] ?? 0) };
}

// The match to carry on with, if there is one. Ignores any that no longer matter,
// such as a fixture already finished on another device.
export function unfinishedMatch(matches, status) {
  return matches
    .filter((match) => {
      if (match.finishedAt) return false;
      // Left over from before there were seasons. It can still be finished.
      if (match.season === undefined) return true;
      return match.season === status?.season.number && (match.friendly || !status.results[match.fixture]);
    })
    .sort((a, b) => a.startedAt - b.startedAt)[0];
}

// The question level for a match. A struggling subject drops one level. If there
// aren't enough questions there yet, the nearest level that has them is used,
// easier ones first. Returns null if none do.
export function levelFor({ subject, difficulty, division, struggling }, questions, now) {
  const wanted = Math.max(1, division + DIFFICULTIES.indexOf(difficulty) - (struggling ? 1 : 0));
  const enough = (level) => questionsFor(questions, { subject, level }, now).length >= MATCH_LENGTH;
  const levels = [...new Set(questions.filter((question) => question.subject === subject).map(({ level }) => level))]
    .filter(enough)
    .sort((a, b) => a - b);
  return levels.findLast((level) => level <= wanted) ?? levels[0] ?? null;
}
