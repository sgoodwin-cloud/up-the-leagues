// The rules of a match. Knows nothing about football, screens or saving.
import { isCurrent, shuffle } from './pick.js';
import { dueRematches, needsVariant, rematchStates } from './rematches.js';

export const MATCH_LENGTH = 10;
export const MAX_REMATCHES = 3;

const WIN_FROM = 7;
const DRAW_FROM = 5;

// Returns 'win', 'draw' or 'defeat'.
export function resultFor(score) {
  if (score >= WIN_FROM) return 'win';
  return score >= DRAW_FROM ? 'draw' : 'defeat';
}

export const questionsFor = (questions, { subject, level }, now) =>
  questions.filter((question) =>
    question.subject === subject && question.level === level && isCurrent(question, now));

// New questions first, then the ones seen longest ago. Any waiting for a rematch
// are only used if there aren't enough others, with the ones due soonest last.
export function pickQuestions(available, answers, count = MATCH_LENGTH, random = Math.random) {
  const lastSeen = new Map();
  for (const { questionId, answeredAt } of answers) {
    lastSeen.set(questionId, Math.max(answeredAt, lastSeen.get(questionId) ?? 0));
  }
  const states = rematchStates(answers);
  const due = ({ id }) => states.get(id)?.due ?? '';
  const seenAt = ({ id }) => lastSeen.get(id) ?? 0;
  return shuffle(available, random)
    .sort((a, b) =>
      Boolean(due(a)) - Boolean(due(b)) || due(b).localeCompare(due(a)) || seenAt(a) - seenAt(b))
    .slice(0, count);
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

// School rematches can appear in any school match, and football in any football match.
export function createMatch({ fixture, opponent, questions, answers, now = Date.now(), random }) {
  const states = rematchStates(answers);
  const available = questionsFor(questions, fixture, now);
  const { group } = available[0];
  const due = dueRematches(questions.filter((question) => question.group === group), states, now);
  const rematches = due.slice(0, MAX_REMATCHES);
  const others = pickQuestions(
    available.filter((question) => !rematches.includes(question)),
    answers,
    MATCH_LENGTH - rematches.length,
    random,
  );
  const picked = shuffle([...rematches, ...others], random);
  const idsOf = (list) => list.map(({ id }) => id);
  const asRematch = picked.filter((question) => due.includes(question));
  return {
    id: crypto.randomUUID(),
    ...fixture,
    opponent,
    questionIds: idsOf(picked),
    rematchIds: idsOf(asRematch),
    variantIds: idsOf(asRematch.filter((question) => needsVariant(question, states))),
    startedAt: now,
    finishedAt: null,
    score: null,
  };
}

// Where a match or training session has got to, worked out from its saved answers.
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
