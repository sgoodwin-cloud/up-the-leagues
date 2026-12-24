// The Table screen: the league table and latest scores, for this season or an earlier one.
import { PLACES_UP, PROMOTION_POINTS, SURVIVAL_POINTS } from './engine/league.js';
import { element } from './element.js';
import { divisionName, placeText, theDivision } from './theme/football.js';

const $ = (id) => document.getElementById(id);

const COLUMNS = ['played', 'won', 'drawn', 'lost', 'difference', 'points'];

let records = [];

// The player's club has no name in the engine. Renaming the club updates these too.
const clubName = (name) =>
  name === null ? element('span', 'own-club', $('club-name').textContent) : element('span', '', name);

function moveMark(moved) {
  if (!moved) return element('span', 'move');
  const up = moved > 0;
  const places = Math.abs(moved);
  const arrow = element('span', '', up ? '▲' : '▼');
  arrow.setAttribute('aria-hidden', 'true');
  return element('span', `move ${up ? 'rise' : 'fall'}`, arrow,
    element('span', 'unseen', `${up ? 'Up' : 'Down'} ${places} ${places === 1 ? 'place' : 'places'}`));
}

function tableRow(row) {
  const club = element('th', 'club', clubName(row.name));
  club.scope = 'row';
  const line = element('tr', `zone-${row.zone}`,
    element('td', 'position', String(row.position)),
    element('td', '', moveMark(row.moved)),
    club,
    ...COLUMNS.map((column) => {
      const value = column === 'difference' && row[column] > 0 ? `+${row[column]}` : String(row[column]).replace('-', '\u2212');
      return element('td', column, value);
    }));
  if (row.isPlayer) line.classList.add('own');
  return line;
}

function news({ season, over, position, champions, outcome, canGoUp }) {
  if (!over) return '';
  const place = `You finished ${placeText(position)}`;
  if (outcome === 'up') return champions ? `You won ${theDivision(season.division)} and went up!` : `${place} and went up.`;
  if (outcome === 'down') return `${place} and went down.`;
  if (champions && !canGoUp) return `You won ${theDivision(season.division)}!`;
  // Seasons from before there was a table.
  if (canGoUp && position <= PLACES_UP) return `${place}. Back then it took ${PROMOTION_POINTS} points to go up.`;
  return `${place}.`;
}

function show() {
  const record = records.find(({ season }) => String(season.number) === $('table-season').value) ?? records.at(-1);
  $('league').hidden = !record;
  $('table-news').hidden = false;
  if (!record) {
    $('table-news').textContent = 'Start your first season to see the table.';
    return;
  }
  const { season, table, played, canGoUp, canGoDown } = record;
  $('table-season').value = String(season.number);
  $('table-name').textContent = `Season ${season.number}, ${divisionName(season.division)}`;
  $('table-news').textContent = news(record);
  $('table-news').hidden = !$('table-news').textContent;
  $('table-rows').replaceChildren(...table.rows.map(tableRow));
  $('key-up').hidden = !canGoUp;
  $('key-up').textContent = `The top three go up. ${PROMOTION_POINTS} points always gets you there.`;
  $('key-title').hidden = canGoUp;
  $('key-down').hidden = !canGoDown;
  $('key-down').textContent = `The bottom three go down. ${SURVIVAL_POINTS} points always keeps you up.`;
  $('latest').hidden = !played;
  $('latest-scores').replaceChildren(...table.latest.map(({ names: [home, away], goals }) =>
    element('li', '', clubName(home), element('strong', '', goals.join('-')), clubName(away))));
}

// Shows the latest season each time the results change.
export function showTable(all) {
  records = all;
  $('table-picker').hidden = records.length < 2;
  // The picker already names the season.
  $('table-name').classList.toggle('unseen', records.length > 1);
  $('table-season').replaceChildren(...records.toReversed().map(({ season }) =>
    new Option(`Season ${season.number}, ${divisionName(season.division)}`, season.number)));
  show();
}

$('table-season').addEventListener('change', show);
