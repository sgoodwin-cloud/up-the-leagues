// The Fixtures and Squad screens, and the season summary on the home screen.
import { resultFor } from './engine/match.js';
import { POINTS, PROMOTION_POINTS, TOP_DIVISION, nextSeasonFrom } from './engine/season.js';
import { showDifficulty } from './match.js';
import { LINE_UP, RESULTS, SUBJECTS, pointsText, scorelineFor } from './theme/football.js';

const $ = (id) => document.getElementById(id);

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function promotionNews({ points, promoted, over, champions, season }) {
  const topDivision = season.division === TOP_DIVISION;
  if (champions) return 'You have the title!';
  if (promoted) return over ? 'Promoted!' : 'Promotion is secured. See how many more you can win.';
  const left = PROMOTION_POINTS - points;
  return `${left} more ${left === 1 ? 'point' : 'points'} to ${topDivision ? 'win the title' : 'go up'}.`;
}

function showSeason(status) {
  $('season').hidden = !status;
  if (!status) return;
  const { season, points, played, results } = status;
  $('season-name').textContent = `Season ${season.number}, Division ${season.division}`;
  $('season-points').textContent = `${pointsText(points)} from ${played} of ${results.length} matches`;
  $('season-progress').style.width = `${Math.min(100, (points / PROMOTION_POINTS) * 100)}%`;
  $('season-target').hidden = status.over;
  $('season-target').textContent = promotionNews(status);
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
      `You start in Division 1, the lowest of ${TOP_DIVISION}. Play 12 matches and get ${PROMOTION_POINTS} points to go up.`;
    return;
  }
  const { counts, points, promoted, champions, season } = status;
  $('season-record').textContent =
    `Won ${counts.win}, drew ${counts.draw}, lost ${counts.defeat}. ${pointsText(points)}.`;
  if (champions) {
    $('new-season-title').textContent = 'Champions!';
    $('new-season-text').textContent = `You've won Division ${TOP_DIVISION}, the top of the pyramid. Can you defend the title?`;
  } else if (promoted) {
    $('new-season-title').textContent = 'Promoted!';
    $('new-season-text').textContent = `You're going up to Division ${next.division}.`;
  } else {
    $('new-season-title').textContent = 'Season over';
    $('new-season-text').textContent =
      `You were ${pointsText(PROMOTION_POINTS - points)} short this time. You stay in Division ${season.division} for another go.`;
  }
}

function showFixtures(status) {
  $('fixtures-season').textContent = status
    ? `Season ${status.season.number}, Division ${status.season.division}. ${pointsText(status.points)} so far.`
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
  showSeason(status);
  showNewSeason(status);
  showFixtures(status);
  showSquad(form);
}
