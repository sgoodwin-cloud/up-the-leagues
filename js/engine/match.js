// The rules of a match. Knows nothing about football, screens or saving.
export const MATCH_LENGTH = 10;

const WIN_FROM = 7;
const DRAW_FROM = 5;

// Returns 'win', 'draw' or 'defeat'.
export function resultFor(score) {
  if (score >= WIN_FROM) return 'win';
  return score >= DRAW_FROM ? 'draw' : 'defeat';
}

export function shuffle(list, random = Math.random) {
  const shuffled = [...list];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// The date where the player is, like 2026-12-23.
export function localDate(now) {
  const date = new Date(now);
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Questions that can be used now. One past its checkBy date waits for review.
export function questionsFor(questions, { subject, level }, now) {
  const today = localDate(now);
  return questions.filter((question) =>
    question.subject === subject &&
    question.level === level &&
    (!question.checkBy || question.checkBy >= today));
}

// New questions first, then the ones seen longest ago.
export function pickQuestions(available, answers, random = Math.random) {
  const lastSeen = new Map();
  for (const { questionId, answeredAt } of answers) {
    lastSeen.set(questionId, Math.max(answeredAt, lastSeen.get(questionId) ?? 0));
  }
  const seenAt = (question) => lastSeen.get(question.id) ?? 0;
  const picked = shuffle(available, random)
    .sort((a, b) => seenAt(a) - seenAt(b))
    .slice(0, MATCH_LENGTH);
  return shuffle(picked, random);
}

// The next fixture in a repeating run. Skips any without enough questions.
// Returns null if none can be played.
export function nextFixture(run, matches, questions, now) {
  const played = matches.filter((match) => match.finishedAt);
  const last = played.reduce((a, b) => (a && a.finishedAt > b.finishedAt ? a : b), null);
  const start = last ? last.fixture + 1 : 0;
  for (let step = 0; step < run.length; step += 1) {
    const fixture = (start + step) % run.length;
    if (questionsFor(questions, run[fixture], now).length >= MATCH_LENGTH) {
      return { ...run[fixture], fixture };
    }
  }
  return null;
}

export function createMatch({ fixture, opponent, questions, answers, now = Date.now(), random }) {
  const available = questionsFor(questions, fixture, now);
  return {
    id: crypto.randomUUID(),
    ...fixture,
    opponent,
    questionIds: pickQuestions(available, answers, random).map((question) => question.id),
    startedAt: now,
    finishedAt: null,
    score: null,
  };
}

// Where a match has got to, worked out from its saved answers.
export function matchProgress(match, answers) {
  const byQuestion = new Map(
    answers.filter((answer) => answer.matchId === match.id).map((answer) => [answer.questionId, answer]),
  );
  const marks = match.questionIds.map((id) => byQuestion.get(id)?.correct ?? null);
  const next = marks.indexOf(null);
  return {
    marks,
    score: marks.filter(Boolean).length,
    position: next === -1 ? marks.length : next,
    complete: next === -1,
  };
}

export function finishMatch(match, answers, now = Date.now()) {
  return { ...match, finishedAt: now, score: matchProgress(match, answers).score };
}
