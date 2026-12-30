// Works out what to do when a device with a club signs in to one online.

export const sortRecords = (records) => {
  const club = { answers: [], matches: [], seasons: [], settings: [] };
  for (const { kind, data } of records) club[kind]?.push(data);
  return club;
};

const played = ({ answers, matches, seasons }) => answers.length + matches.length + seasons.length > 0;

// Returns 'combine', 'replace', or 'ask' if the player has to choose.
export function howToConnect(here, online) {
  if (!played(online)) return 'combine';
  // Nothing but a name here, so the club online takes over.
  if (!played(here)) return 'replace';
  const known = new Set(online.matches.map(({ id }) => id));
  return here.matches.some(({ id }) => known.has(id)) ? 'combine' : 'ask';
}

// What the player sees when choosing between two clubs.
export function describeClub({ settings, seasons, matches }) {
  return {
    name: settings.find(({ key }) => key === 'club-name')?.value ?? null,
    season: Math.max(0, ...seasons.map(({ number }) => number)),
    matches: matches.filter(({ finishedAt }) => finishedAt).length,
    lastPlayed: Math.max(0, ...matches.map(({ updatedAt }) => updatedAt)),
  };
}
