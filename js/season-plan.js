// Which subjects play in a season. The order decides whose turn it is for the
// harder matches, so changing it changes the seasons still to come.
export const PLAN = {
  doubles: ['maths', 'science'],
  singles: ['english', 'history', 'geography', 'french', 'german'],
  extras: ['premier-league', 'european-football', 'international-football', 'football-history'],
};

export const ALL_SUBJECTS = [...PLAN.doubles, ...PLAN.singles, ...PLAN.extras];
