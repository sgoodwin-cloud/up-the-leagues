import assert from 'node:assert/strict';
import test from 'node:test';
import { howToConnect } from '../js/engine/clubs.js';
import { rescoreMatches } from '../js/engine/match.js';

const club = (extra = {}) => ({ answers: [], matches: [], seasons: [], settings: [], ...extra });
const played = (id) => club({ matches: [{ id, finishedAt: 5 }] });

test('only asks when both places have a club of their own', () => {
  assert.equal(howToConnect(played('a'), club()), 'combine');
  assert.equal(howToConnect(club(), club()), 'combine');
  assert.equal(howToConnect(club({ settings: [{ key: 'club-name' }] }), played('a')), 'replace');
  assert.equal(howToConnect(played('a'), played('b')), 'ask');
  // The same club, moved over with a backup file.
  assert.equal(howToConnect(played('a'), played('a')), 'combine');
});

test('corrects a finished match whose score no longer fits its answers', () => {
  const match = { id: 'm', questionIds: ['q1', 'q2'], finishedAt: 5, score: 2 };
  const answer = (questionId, correct) => ({ matchId: 'm', questionId, correct });
  assert.deepEqual(rescoreMatches([match], [answer('q1', true), answer('q2', false)]).map(({ score }) => score), [1]);
  assert.deepEqual(rescoreMatches([match], [answer('q1', true), answer('q2', true)]), []);
  // Some answers haven't arrived yet, so leave it alone.
  assert.deepEqual(rescoreMatches([match], [answer('q1', true)]), []);
});
