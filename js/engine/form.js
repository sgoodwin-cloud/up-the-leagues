// How each subject is going, worked out from the saved answers: a rating to
// show, and whether its questions should be easier for a while.
export const START_RATING = 50;

const MIN_RATING = 1;
const MAX_RATING = 99;
const GAINS = { easy: 1, medium: 2, hard: 3 };
const TRAINING_GAIN = 1;

const RECENT = 20;
const ENOUGH = 10;
const STRUGGLING_BELOW = 0.5;
const RECOVERED_FROM = 0.7;

// since leaves out anything answered before the first season.
// Returns { rating, struggling } for each subject, by name.
export function subjectForm({ subjects, questions, matches, answers, since = 0 }) {
  const subjectOf = new Map(questions.map(({ id, subject }) => [id, subject]));
  const difficultyOf = new Map(matches.map(({ id, difficulty }) => [id, difficulty]));
  const form = new Map(subjects.map((subject) =>
    [subject, { rating: START_RATING, struggling: false, recent: [] }]));

  for (const answer of answers.toSorted((a, b) => a.answeredAt - b.answeredAt)) {
    const state = form.get(subjectOf.get(answer.questionId));
    if (!state || answer.answeredAt < since) continue;

    const gain = GAINS[difficultyOf.get(answer.matchId)] ?? TRAINING_GAIN;
    const rating = state.rating + (answer.correct ? gain : -1);
    state.rating = Math.min(MAX_RATING, Math.max(MIN_RATING, rating));

    state.recent = [...state.recent, answer.correct].slice(-RECENT);
    if (state.recent.length < ENOUGH) continue;
    const share = state.recent.filter(Boolean).length / state.recent.length;
    if (state.struggling ? share >= RECOVERED_FROM : share < STRUGGLING_BELOW) {
      state.struggling = !state.struggling;
      // Judge the next change only on answers given since this one.
      state.recent = [];
    }
  }
  return new Map([...form].map(([subject, { rating, struggling }]) => [subject, { rating, struggling }]));
}
