// The rules of a season: fixtures, points and promotion. Which subjects play
// comes from a plan, so another version of the app could use its own.
import { MATCH_LENGTH, questionsFor, resultFor } from './match.js';
import { seededRandom, shuffle } from './pick.js';

export const PROMOTION_POINTS = 22;
export const TOP_DIVISION = 8;
export const POINTS = { win: 3, draw: 1, defeat: 0 };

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
    startedAt: now,
  };
}

// Where the latest season has got to. Returns null before the first one.
export function seasonStatus(seasons, matches) {
  if (!seasons.length) return null;
  const season = seasons.reduce((a, b) => (a.number > b.number ? a : b));
  const own = matches.filter((match) => match.season === season.number);
  const played = own.filter((match) => match.finishedAt && !match.friendly)
    .sort((a, b) => a.finishedAt - b.finishedAt);
  // If two devices played the same fixture, the first one finished counts.
  const results = season.fixtures.map((_, index) => played.find(({ fixture }) => fixture === index) ?? null);
  const counts = { win: 0, draw: 0, defeat: 0 };
  for (const match of results) if (match) counts[resultFor(match.score)] += 1;
  const points = counts.win * POINTS.win + counts.draw * POINTS.draw;
  const next = results.indexOf(null);
  const promoted = points >= PROMOTION_POINTS;
  return {
    season,
    results,
    counts,
    points,
    played: results.filter(Boolean).length,
    next: next === -1 ? null : next,
    over: next === -1,
    promoted,
    champions: promoted && season.division === TOP_DIVISION,
    friendlyPlayed: own.some((match) => match.friendly),
  };
}

export function nextSeasonFrom(status) {
  if (!status) return { number: 1, division: 1 };
  const { number, division } = status.season;
  return {
    number: number + 1,
    division: status.promoted ? Math.min(division + 1, TOP_DIVISION) : division,
  };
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
