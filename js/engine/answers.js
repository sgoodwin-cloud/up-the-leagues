// The record kept for every answer. Rematches and ratings are worked out from these.
export const MODES = ['match', 'training'];

// question is what the player saw: the original wording or its variant.
export function createAnswer({ questionId, question, chosen, usedVariant = false, mode, matchId = null, now = Date.now() }) {
  if (!questionId) throw new Error('An answer needs a question ID');
  if (!question.options.includes(chosen)) throw new Error(`"${chosen}" is not an option for ${questionId}`);
  if (!MODES.includes(mode)) throw new Error(`Unknown mode "${mode}"`);
  if (mode === 'match' && !matchId) throw new Error('A match answer needs a match ID');

  return {
    // A match question can only be answered once, even with the app open twice.
    id: mode === 'match' ? `${matchId}:${questionId}` : crypto.randomUUID(),
    questionId,
    answeredAt: now,
    chosen,
    correct: chosen === question.answer,
    usedVariant,
    mode,
    matchId,
  };
}
