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
};

export const DIFFICULTIES = {
  easy: { label: 'Easy', opponent: 'near the bottom of the table' },
  medium: { label: 'Medium', opponent: 'mid-table' },
  hard: { label: 'Hard', opponent: 'title rivals' },
};

// All invented.
const OPPONENTS = {
  easy: ['Pebbleford Town', 'Old Quarry', 'Saltmarsh Athletic', 'Foxhollow Rangers'],
  medium: ['Thistlewick United', 'Gullhaven Town', 'Netherwick Albion', 'Cinder Vale'],
  hard: ['Copperstone City', 'Brackenmoor United', 'Lantern Bay', 'Ravensgate Rovers'],
};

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

// Works through the list, so the same match always shows the same opponent.
export const opponentFor = (difficulty, matchesPlayed) =>
  OPPONENTS[difficulty][matchesPlayed % OPPONENTS[difficulty].length];
