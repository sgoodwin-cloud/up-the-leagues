// The set run of matches for Milestone 1. Seasons replace this in Milestone 2.
// A saved match remembers its place in this list, so only ever add to the end.
const LEVELS = { easy: 1, medium: 2, hard: 3 };
const at = (difficulty, subjects) =>
  subjects.map((subject) => ({ subject, difficulty, level: LEVELS[difficulty] }));

const EVERY_SUBJECT = [
  'science', 'english', 'history', 'premier-league',
  'geography', 'french', 'german', 'maths',
];

export const FRIENDLIES = [
  ...at('easy', ['maths', 'premier-league']),
  ...at('medium', ['maths', 'premier-league']),
  ...at('hard', ['maths', 'premier-league']),
  ...at('easy', EVERY_SUBJECT),
  ...at('medium', EVERY_SUBJECT),
  ...at('hard', EVERY_SUBJECT),
];
