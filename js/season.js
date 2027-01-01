// The Fixtures and Squad screens, and the season summary on the home screen.
import { POINTS, PROMOTION_POINTS, SURVIVAL_POINTS } from './engine/league.js';
import { resultFor } from './engine/match.js';
import { TOP_DIVISION, nextSeasonFrom } from './engine/season.js';
import { element } from './element.js';
import { showDifficulty } from './match.js';
import {
  LINE_UP, RESULTS, SUBJECTS, divisionName, groundFor, placeText, pointsText, scorelineFor, theDivision,
} from './theme/football.js';

const $ = (id) => document.getElementById(id);

// What the player still needs, while the season is on.
function targetNews({ points, played, results, position, canGoUp, canGoDown, sureToGoUp, sureToStay }) {
  if (sureToGoUp) return 'Promotion is secured. See how high you can finish.';
  const canStillWin = (results.length - played) * POINTS.win;
  const news = [];
  const needed = PROMOTION_POINTS - points;
  if (!canGoUp) news.push('Finish top to win the title.');
  else if (needed <= canStillWin) news.push(`${pointsText(needed).replace(' ', ' more ')} and you're sure to go up.`);
  else news.push(`The top three go up. You're ${placeText(position)}.`);
  if (canGoDown) {
    const toStay = SURVIVAL_POINTS - points;
    if (sureToStay) news.push("You can't go down.");
    else if (toStay <= canStillWin) news.push(`${pointsText(toStay).replace(' ', ' more ')} and you're sure to stay up.`);
    else news.push('The bottom three go down.');
  }
  return news.join(' ');
}

// A new ground opens when the first season there starts.
function showGround(status) {
  $('ground').src = groundFor(status?.season.division ?? 1);
  $('ground').hidden = false;
}

function showSeason(status) {
  $('season').hidden = !status;
  if (!status) return;
  const { season, points, played, results, position } = status;
  $('season-name').textContent = `Season ${season.number}, ${divisionName(season.division)}`;
  $('season-points').textContent = `${pointsText(points)} from ${played} of ${results.length} matches`;
  $('season-position').hidden = !played;
  $('season-position').textContent = `${placeText(position)} in the table`;
  $('season-progress').style.width = `${Math.min(100, (points / PROMOTION_POINTS) * 100)}%`;
  $('season-target').hidden = status.over;
  $('season-target').textContent = targetNews(status);
}

function seasonEnding({ season, position, champions, outcome }, next) {
  const here = theDivision(season.division);
  const there = theDivision(next.division);
  if (champions) {
    return ['Champions!', outcome === 'up'
      ? `You've won ${here}! You're going up to ${there}.`
      : `You've won ${here}, the top of the pyramid. Can you defend the title?`];
  }
  const place = `You finished ${placeText(position)}`;
  if (outcome === 'up') return ['Promoted!', `${place}, so you're going up to ${there}.`];
  if (outcome === 'down') {
    return ['Relegated', `${place}, so you're going down to ${there}. Finish in the top three there to come straight back up.`];
  }
  return ['Season over', `${place}. You stay in ${here} for another go.`];
}

// Shown before the first season and at the end of each one.
function showNewSeason(status) {
  const show = !status || status.over;
  $('new-season').hidden = !show;
  if (!show) return;
  const next = nextSeasonFrom(status);
  $('start-season').textContent = `Start Season ${next.number}`;
  $('season-record').hidden = !status;
  if (!status) {
    $('new-season-title').textContent = 'Your first season';
    $('new-season-text').textContent =
      `You start in ${theDivision(next.division)}, the lowest of ${TOP_DIVISION} divisions. Play 12 matches and finish in the top three to go up. ${PROMOTION_POINTS} points always gets you there.`;
    return;
  }
  const { counts, points } = status;
  $('season-record').textContent =
    `Won ${counts.win}, drew ${counts.draw}, lost ${counts.defeat}. ${pointsText(points)}.`;
  [$('new-season-title').textContent, $('new-season-text').textContent] = seasonEnding(status, next);
}

function showFixtures(status) {
  $('fixtures-season').textContent = status
    ? `Season ${status.season.number}, ${divisionName(status.season.division)}. ${pointsText(status.points)} so far.`
    : 'Start your first season to see the fixtures.';
  $('fixture-list').hidden = !status;
  $('fixture-list').replaceChildren(...(status?.season.fixtures ?? []).map((fixture, index) => {
    const badge = element('span', '');
    showDifficulty(badge, fixture.difficulty);
    const match = status.results[index];
    const outcome = element('span', 'outcome');
    if (match) {
      const result = resultFor(match.score);
      outcome.append(
        `${RESULTS[result].short} ${scorelineFor(match.score)}`,
        element('span', 'points', pointsText(POINTS[result])),
      );
    } else if (index === status.next) {
      outcome.append('Next');
    }
    return element('li', index === status.next ? 'next' : '',
      element('span', 'number', String(index + 1)),
      element('span', 'subject', element('strong', '', SUBJECTS[fixture.subject]), ' ', badge),
      element('span', 'opponent', `v ${fixture.opponent}`),
      outcome);
  }));
}

function showSquad(form) {
  $('pitch').replaceChildren(...LINE_UP.map((line) =>
    element('ul', '', ...line.map((subject) =>
      element('li', '',
        element('strong', '', String(form.get(subject).rating)),
        element('span', '', SUBJECTS[subject]))))));
}

export function showSeasonScreens(status, form) {
  showGround(status);
  showSeason(status);
  showNewSeason(status);
  showFixtures(status);
  showSquad(form);
}
