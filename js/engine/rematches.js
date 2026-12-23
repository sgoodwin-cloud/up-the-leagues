// Learning from mistakes. Everything here is worked out from the saved answers.
import { addDays, localDate } from './dates.js';
import { isCurrent, shuffle } from './pick.js';

export const FIRST_GAP = 2;
export const FINAL_GAP = 14;
export const TRAINING_LENGTH = 10;

// The state of every question ever answered wrong, by question ID:
//   { stage: 'first' or 'final', due: '2026-12-25' }, or { stage: 'mastered' }
export function rematchStates(answers) {
  const states = new Map();
  for (const { questionId, correct, answeredAt } of answers.toSorted((a, b) => a.answeredAt - b.answeredAt)) {
    const day = localDate(answeredAt);
    const state = states.get(questionId);
    if (!correct) {
      states.set(questionId, { stage: 'first', due: addDays(day, FIRST_GAP) });
    } else if (state?.due <= day) {
      states.set(questionId, state.stage === 'first'
        ? { stage: 'final', due: addDays(day, FINAL_GAP) }
        : { stage: 'mastered' });
    }
    // A right answer before the due date changes nothing.
  }
  return states;
}

// Questions due a rematch now, longest overdue first.
export function dueRematches(questions, states, now) {
  const today = localDate(now);
  return shuffle(questions)
    .filter((question) => states.get(question.id)?.due <= today && isCurrent(question, now))
    .sort((a, b) => states.get(a.id).due.localeCompare(states.get(b.id).due));
}

// The final check uses the variant, if the question has one.
export const needsVariant = (question, states) =>
  Boolean(question.variant) && states.get(question.id)?.stage === 'final';

// Counts for the home screen. busyIds are in an unfinished match, so they wait.
export function trainingStatus({ questions, answers, busyIds = [], now }) {
  const today = localDate(now);
  const states = rematchStates(answers);
  const current = questions.filter((question) => isCurrent(question, now));
  const waiting = current.map(({ id }) => states.get(id)).filter((state) => state?.due > today);
  const doneToday = answers.filter((answer) =>
    answer.mode === 'training' && localDate(answer.answeredAt) === today).length;
  const due = dueRematches(current, states, now).filter(({ id }) => !busyIds.includes(id));
  return {
    due,
    // Leaving training early keeps the rest of the day's questions.
    left: Math.min(due.length, Math.max(0, TRAINING_LENGTH - doneToday)),
    doneToday,
    waiting: waiting.length,
    nextDue: waiting.map(({ due: day }) => day).sort()[0] ?? null,
    mastered: [...states.values()].filter(({ stage }) => stage === 'mastered').length,
  };
}

export function createTraining({ questions, answers, busyIds, now = Date.now() }) {
  const { due, left } = trainingStatus({ questions, answers, busyIds, now });
  const states = rematchStates(answers);
  const picked = due.slice(0, left);
  return {
    id: crypto.randomUUID(),
    mode: 'training',
    questionIds: picked.map(({ id }) => id),
    rematchIds: picked.map(({ id }) => id),
    variantIds: picked.filter((question) => needsVariant(question, states)).map(({ id }) => id),
  };
}
