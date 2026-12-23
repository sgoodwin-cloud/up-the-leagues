// The club's home screen: what's next, and moving in and out of matches.
import { createMatch, nextFixture, resultFor } from './engine/match.js';
import { FRIENDLIES } from './friendlies.js';
import { showDifficulty, startMatchScreen } from './match.js';
import { DIFFICULTIES, RESULTS, SUBJECTS, opponentFor, scorelineFor } from './theme/football.js';

const $ = (id) => document.getElementById(id);

export async function startGame({ store, questions }) {
  let next = null;

  function showLastMatch(finished) {
    const last = finished.at(-1);
    $('last-match').hidden = !last;
    if (!last) return;
    const { short } = RESULTS[resultFor(last.score)];
    $('last-match').textContent = `Last match: ${short} ${scorelineFor(last.score)} v ${last.opponent}`;
  }

  async function refresh() {
    const matches = await store.allMatches();
    const finished = matches
      .filter((match) => match.finishedAt)
      .sort((a, b) => a.finishedAt - b.finishedAt);
    const unfinished = matches
      .filter((match) => !match.finishedAt)
      .sort((a, b) => a.startedAt - b.startedAt)[0];

    showLastMatch(finished);
    if (unfinished) {
      next = { match: unfinished };
    } else {
      const fixture = nextFixture(FRIENDLIES, matches, questions, Date.now());
      next = fixture && { fixture, opponent: opponentFor(fixture.difficulty, finished.length) };
    }

    $('no-match').hidden = Boolean(next);
    $('next-match').hidden = !next;
    if (!next) return;
    const { subject, difficulty } = next.match ?? next.fixture;
    $('next-title').textContent = next.match ? 'Match in progress' : 'Next match';
    $('next-subject').textContent = SUBJECTS[subject];
    showDifficulty($('next-difficulty'), difficulty);
    $('next-opponent').textContent =
      `v ${next.match?.opponent ?? next.opponent}, ${DIFFICULTIES[difficulty].opponent}`;
    $('kick-off').textContent = next.match ? 'Carry on' : 'Kick off';
  }

  function showMatch(playing) {
    $('match').hidden = !playing;
    $('club').hidden = playing;
  }

  const screen = startMatchScreen({
    store,
    questions,
    async onLeave() {
      await refresh();
      showMatch(false);
      $('content').scrollTo(0, 0);
    },
  });

  $('kick-off').addEventListener('click', async () => {
    $('kick-off').disabled = true;
    $('kick-off-error').textContent = '';
    try {
      if (!next.match) {
        const match = createMatch({ ...next, questions, answers: await store.allAnswers() });
        await store.saveMatch(match);
        next = { match };
      }
      showMatch(true);
      await screen.open(next.match);
    } catch {
      showMatch(false);
      $('kick-off-error').textContent = "The match didn't start. Try again.";
    }
    $('kick-off').disabled = false;
  });

  await refresh();
}
