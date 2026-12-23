// Small helpers for choosing questions.
import { localDate } from './dates.js';

export function shuffle(list, random = Math.random) {
  const shuffled = [...list];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// A question past its checkBy date waits until it has been reviewed.
export const isCurrent = (question, now) =>
  !question.checkBy || question.checkBy >= localDate(now);
