// The club's home screen: what's next, and moving in and out of matches.
import { createMatch, nextFixture, resultFor } from './engine/match.js';
import { createTraining, trainingStatus } from './engine/rematches.js';
import { FRIENDLIES } from './friendlies.js';
import { showDifficulty, startMatchScreen } from './match.js';
import { DIFFICULTIES, RESULTS, SUBJECTS, dayName, opponentFor, scorelineFor } from './theme/football.js';

const $ = (id) => document.getElementById(id);

// onHome runs each time the player comes back to the club.
export async function startGame({ store, questions, onHome }) {
  const known = new Set(questions.map(({ id }) => id));
  let next = null;
  // Questions in an unfinished match can't be used for training as well.
  let busyIds = [];

  function showLastMatch(finished) {
    const last = finished.at(-1);
    $('last-match').hidden = !last;
    if (!last) return;
    const { short } = RESULTS[resultFor(last.score)];
    $('last-match').textContent = `Last match: ${short} ${scorelineFor(last.score)} v ${last.opponent}`;
  }

  function showTraining(answers) {
    const { due, left, doneToday, waiting, nextDue, mastered } =
      trainingStatus({ questions, answers, busyIds, now: Date.now() });
    const count = (number) => `${number} ${number === 1 ? 'rematch' : 'rematches'}`;
    $('training').hidden = !(due.length || waiting || mastered);
    $('start-training').hidden = !left;
    if (left) {
      $('training-status').textContent = `${count(due.length)} ready. Win them back in training or in matches.`;
    } else if (due.length) {
      $('training-status').textContent = `That's today's training done. ${count(due.length)} still to win back.`;
    } else if (waiting) {
      $('training-status').textContent =
        `${doneToday ? "That's today's training done. " : ''}${count(waiting)} to come, from ${dayName(nextDue)}.`;
    } else {
      $('training-status').textContent = 'Nothing to win back at the moment.';
    }
    $('mastered').hidden = !mastered;
    $('mastered').textContent = `${mastered} mastered so far`;
  }

  async function refresh() {
    const matches = await store.allMatches();
    const finished = matches
      .filter((match) => match.finishedAt)
      .sort((a, b) => a.finishedAt - b.finishedAt);
    const unfinished = matches
      // A backup from a newer version can hold questions this one doesn't have.
      .filter((match) => !match.finishedAt && match.questionIds.every((id) => known.has(id)))
      .sort((a, b) => a.startedAt - b.startedAt)[0];

    showLastMatch(finished);
    busyIds = unfinished?.questionIds ?? [];
    showTraining(await store.allAnswers());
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
      onHome();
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

  $('start-training').addEventListener('click', async () => {
    $('start-training').disabled = true;
    $('training-error').textContent = '';
    try {
      const training = createTraining({ questions, answers: await store.allAnswers(), busyIds });
      if (training.questionIds.length) {
        showMatch(true);
        await screen.open(training);
      } else {
        await refresh();
      }
    } catch {
      showMatch(false);
      $('training-error').textContent = "Training didn't start. Try again.";
    }
    $('start-training').disabled = false;
  });

  // Rematches become due overnight, so catch up when the app is reopened.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !$('club').hidden) refresh();
  });

  await refresh();
  return { refresh };
}
