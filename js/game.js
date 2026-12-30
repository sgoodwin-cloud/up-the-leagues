// The club's home screen: what's next, and moving in and out of matches.
import { subjectForm } from './engine/form.js';
import { createMatch, resultFor } from './engine/match.js';
import { createTraining, trainingStatus } from './engine/rematches.js';
import {
  createSeason, levelFor, nextSeasonFrom, seasonRecords, sittingOut, unfinishedMatch,
} from './engine/season.js';
import { showDifficulty, startMatchScreen } from './match.js';
import { ALL_SUBJECTS, PLAN } from './season-plan.js';
import { showSeasonScreens } from './season.js';
import { showTable } from './table.js';
import { hideTabs, showTab, startTabs } from './tabs.js';
import {
  DIFFICULTIES, RESULTS, SUBJECTS, dayName, friendlyOpponent, goalsFor, opponentsIn, scorelineFor,
} from './theme/football.js';

const $ = (id) => document.getElementById(id);

// Tells one match on the home screen from another.
const nameOf = (wanted) => wanted && (wanted.match?.id
  ?? [wanted.fixture.season, wanted.fixture.friendly ? 'friendly' : wanted.fixture.fixture].join(':'));

// onHome runs each time the player comes back to the club. catchUp fetches the
// latest from the player's other devices, and says whether anything changed.
export async function startGame({ store, questions, onHome, catchUp }) {
  const known = new Set(questions.map(({ id }) => id));
  let status = null;
  let form = null;
  let next = null;
  let friendly = null;
  // Questions in an unfinished match can't be used for training as well.
  let busyIds = [];

  // Adds the question level, or returns null if no level has enough questions.
  function ready(fixture, opponent, now) {
    const { struggling } = form.get(fixture.subject);
    const level = levelFor({ ...fixture, division: status.season.division, struggling }, questions, now);
    return level && { fixture: { ...fixture, level, season: status.season.number }, opponent };
  }

  function seasonMatch(now) {
    const { opponent, ...fixture } = status.season.fixtures[status.next];
    return ready({ ...fixture, fixture: status.next }, opponent, now);
  }

  // Uses the subject that sits the season out, so it never takes a season's questions.
  function friendlyMatch(now) {
    const { number } = status.season;
    return ready(
      { subject: sittingOut(PLAN, number), difficulty: 'easy', fixture: 0, friendly: true },
      friendlyOpponent(number), now);
  }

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
    const answers = await store.allAnswers();
    const seasons = await store.allSeasons();
    const now = Date.now();
    const records = seasonRecords(seasons, matches, goalsFor);
    status = records.at(-1) ?? null;
    form = subjectForm({
      subjects: ALL_SUBJECTS,
      questions,
      matches,
      answers,
      since: seasons.reduce((first, { startedAt }) => Math.min(first, startedAt), Infinity),
    });
    // A backup from a newer version can hold questions this one doesn't have.
    const unfinished = unfinishedMatch(
      matches.filter((match) => match.questionIds.every((id) => known.has(id))), status);

    showSeasonScreens(status, form);
    showTable(records);
    showLastMatch(matches
      .filter((match) => match.finishedAt)
      .sort((a, b) => a.finishedAt - b.finishedAt));
    busyIds = unfinished?.questionIds ?? [];
    showTraining(answers);

    const playing = status && !status.over;
    next = unfinished ? { match: unfinished } : playing ? seasonMatch(now) : null;
    friendly = !unfinished && playing && !status.friendlyPlayed ? friendlyMatch(now) : null;

    // The new season waits until an old match has been finished.
    if (unfinished) $('new-season').hidden = true;
    $('friendly').hidden = !friendly;
    if (friendly) $('friendly-match').textContent = `${SUBJECTS[friendly.fixture.subject]} v ${friendly.opponent}.`;
    $('no-match').hidden = !(playing && !next);
    $('next-match').hidden = !next;
    $('tabs').hidden = $('home').hidden || !$('match').hidden;
    if (!next) return;
    const { subject, difficulty } = next.match ?? next.fixture;
    $('next-title').textContent = next.match
      ? `${next.match.friendly ? 'Friendly' : 'Match'} in progress`
      : `Match ${status.next + 1} of ${status.results.length}`;
    $('next-subject').textContent = SUBJECTS[subject];
    showDifficulty($('next-difficulty'), difficulty);
    const opponent = next.match?.opponent ?? next.opponent;
    $('next-opponent').textContent = next.match?.friendly
      ? `v ${opponent}`
      : `v ${opponent}, ${DIFFICULTIES[difficulty].opponent}`;
    $('kick-off').textContent = next.match ? 'Carry on' : 'Kick off';
  }

  function showMatch(playing) {
    if (playing) hideTabs();
    else showTab('club');
    $('match').hidden = !playing;
    $('tabs').hidden = playing;
  }

  const screen = startMatchScreen({
    store,
    questions,
    async onLeave() {
      await refresh();
      showMatch(false);
      onHome();
    },
  });
  startTabs();

  // current returns the match its button is offering.
  async function play(button, error, current) {
    button.disabled = true;
    error.textContent = '';
    try {
      const offered = nameOf(current());
      if (await catchUp()) await refresh();
      const wanted = current();
      if (nameOf(wanted) !== offered) {
        $('home-news').textContent = "You've played on another device since, so here's what's next now.";
        $('content').scrollTo(0, 0);
        button.disabled = false;
        return;
      }
      $('home-news').textContent = '';
      let { match } = wanted;
      if (!match) {
        match = createMatch({ ...wanted, questions, answers: await store.allAnswers() });
        await store.saveMatch(match);
        // If opening it fails, the button carries on with this one.
        next = { match };
        friendly = { match };
      }
      showMatch(true);
      await screen.open(match);
    } catch {
      showMatch(false);
      error.textContent = "The match didn't start. Try again.";
    }
    button.disabled = false;
  }

  $('kick-off').addEventListener('click', () => play($('kick-off'), $('kick-off-error'), () => next));
  $('play-friendly').addEventListener('click', () => play($('play-friendly'), $('friendly-error'), () => friendly));

  $('start-season').addEventListener('click', async () => {
    $('start-season').disabled = true;
    $('season-error').textContent = '';
    try {
      if (await catchUp()) await refresh();
      // Already started on another device.
      if (status && !status.over) {
        $('start-season').disabled = false;
        return;
      }
      const { number, division } = nextSeasonFrom(status);
      await store.addSeason(createSeason({ plan: PLAN, number, division, opponents: opponentsIn(division) }));
      await refresh();
      $('content').scrollTo(0, 0);
      $('kick-off').focus();
    } catch (error) {
      // Already started, most likely in another tab.
      if (error?.name === 'ConstraintError') await refresh();
      else $('season-error').textContent = "The season didn't start. Try again.";
    }
    $('start-season').disabled = false;
  });

  $('start-training').addEventListener('click', async () => {
    $('start-training').disabled = true;
    $('training-error').textContent = '';
    try {
      if (await catchUp()) await refresh();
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
    if (!document.hidden && $('match').hidden) refresh();
  });

  await refresh();
  return { refresh };
}
