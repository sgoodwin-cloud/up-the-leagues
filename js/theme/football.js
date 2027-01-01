// The football words. Another theme could replace this file and css/theme.css.
export const SUBJECTS = {
  maths: 'Maths',
  science: 'Science',
  english: 'English',
  history: 'History',
  geography: 'Geography',
  french: 'French',
  german: 'German',
  'premier-league': 'Premier League',
  'european-football': 'European football',
  'international-football': 'International football',
  'football-history': 'Football history',
};

// The eleven subjects as a team, from the front row to the goalkeeper.
export const LINE_UP = [
  ['european-football', 'premier-league', 'international-football'],
  ['science', 'maths', 'football-history'],
  ['geography', 'french', 'german', 'history'],
  ['english'],
];

export const DIFFICULTIES = {
  easy: { label: 'Easy', opponent: 'near the bottom of the table' },
  medium: { label: 'Medium', opponent: 'mid-table' },
  hard: { label: 'Hard', opponent: 'title rivals' },
};

// All invented. A season needs six easy, three medium and three hard. Divisions
// take turns with these lists.
const OPPONENTS = [{
  easy: ['Pebbleford Town', 'Old Quarry', 'Saltmarsh Athletic', 'Foxhollow Rangers', 'Mudlark Rovers', 'Gorsebank'],
  medium: ['Thistlewick United', 'Gullhaven Town', 'Netherwick Albion', 'Cinder Vale'],
  hard: ['Copperstone City', 'Brackenmoor United', 'Lantern Bay', 'Ravensgate Rovers'],
}, {
  easy: ['Mossbrook Vale', 'Dunfell Athletic', 'Wrenlow Town', 'Hollinbank', 'Tarnside Rangers', 'Quillbury'],
  medium: ['Kestrelham', 'Ashenmoor Albion', 'Port Marrow'],
  hard: ['Ironmere City', 'Silverbeck United', 'Vantry Park'],
}];

// From the lowest division to the highest.
const DIVISIONS = [
  'County League', 'Regional League', 'Regional Premier', 'National League',
  'League Two', 'League One', 'Championship', 'Premier Division',
];

const FRIENDLY_OPPONENTS = ['Lighthouse Keepers XI', 'Canal Street Casuals', 'Village Green XI', 'Night Shift FC'];

const SCORELINES = ['0-3', '0-3', '0-3', '1-3', '1-2', '1-1', '2-2', '2-1', '3-1', '4-1', '5-0'];

export const RESULTS = {
  win: { title: 'You win!', short: 'Won' },
  draw: { title: "It's a draw", short: 'Drew' },
  defeat: { title: 'Defeat', short: 'Lost' },
};

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export const dayName = (day) => DAY.format(new Date(`${day}T12:00:00`));

// What happens to a question next. state comes from the rematch rules.
export function rematchNews(state, correct, wasRematch) {
  if (!correct) return `You'll get a rematch from ${dayName(state.due)}.`;
  if (!wasRematch) return '';
  return state.stage === 'mastered'
    ? "Rematch won. You've mastered this one!"
    : `Rematch won. There's one last check from ${dayName(state.due)}.`;
}

export const scorelineFor = (score) => SCORELINES[Math.min(score, SCORELINES.length - 1)];

// The same scoreline as goals for and against.
export const goalsFor = (score) => scorelineFor(score).split('-').map(Number);

// The club's home ground, which grows with each division.
export const groundFor = (division) => `grounds/division-${division}.webp`;

export const divisionName = (division) => DIVISIONS[division - 1];

// For the middle of a sentence: "the Championship", but "League One".
export const theDivision = (division) =>
  `${divisionName(division).startsWith('League') ? '' : 'the '}${divisionName(division)}`;

const ENDINGS = { one: 'st', two: 'nd', few: 'rd', other: 'th' };
const PLURALS = new Intl.PluralRules('en-GB', { type: 'ordinal' });
export const placeText = (place) => `${place}${ENDINGS[PLURALS.select(place)]}`;

export const opponentsIn = (division) => OPPONENTS[(division - 1) % OPPONENTS.length];

export const friendlyOpponent = (season) =>
  FRIENDLY_OPPONENTS[(season - 1) % FRIENDLY_OPPONENTS.length];

export const pointsText = (points) => `${points} ${points === 1 ? 'point' : 'points'}`;
