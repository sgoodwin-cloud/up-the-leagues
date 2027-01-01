import {
  expect, findOption, kickOff, nameClub, openApp, playMatch, startSeason, test,
} from './fixtures.mjs';

const tab = (page, name) => page.getByRole('navigation').getByRole('button', { name });

// Saves finished matches for the current season, without playing them.
async function skipMatches(page, scores) {
  await page.evaluate(async (all) => {
    const { openStore } = await import('./js/engine/store.js');
    const store = await openStore();
    const season = (await store.allSeasons()).at(-1);
    for (const [index, score] of all.entries()) {
      await store.saveMatch({
        ...season.fixtures[index], id: `skipped-${season.number}-${index}`, season: season.number, fixture: index, level: 1,
        questionIds: [], startedAt: Date.now(), finishedAt: Date.now() + index, score,
      });
    }
  }, scores);
  await page.reload();
}

test('a season runs from the first match to promotion and on to the next', async ({ page, site }) => {
  await startSeason(page, site);
  await expect(page.locator('#ground')).toHaveAttribute('src', 'grounds/division-1.webp');
  // Six wins, three draws and two defeats: 21 points with one to play.
  await skipMatches(page, [7, 8, 9, 10, 7, 7, 5, 6, 5, 4, 0]);
  await expect(page.locator('#season-points')).toHaveText('21 points from 11 of 12 matches');
  await expect(page.locator('#season-target')).toHaveText("1 more point and you're sure to go up.");
  await page.getByRole('button', { name: 'Kick off' }).click();
  await playMatch(page, { right: (number) => number <= 5 });
  await expect(page.locator('#result-points')).toHaveText('1 point');
  await page.getByRole('button', { name: 'Back to the club' }).click();

  await expect(page.getByRole('heading', { name: 'Promoted!' })).toBeVisible();
  await expect(page.locator('#season-record')).toHaveText('Won 6, drew 4, lost 2. 22 points.');
  await expect(page.getByRole('button', { name: 'Kick off' })).toBeHidden();
  await page.reload();
  await page.getByRole('button', { name: 'Start Season 2' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 2, Regional League');
  await expect(page.locator('#ground')).toHaveAttribute('src', 'grounds/division-2.webp');
  await expect(page.locator('#season-target')).toHaveText(
    "22 more points and you're sure to go up. 13 more points and you're sure to stay up.");
  await expect(page.locator('#next-title')).toHaveText('Match 1 of 12');
  await page.getByRole('button', { name: 'Kick off' }).click();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 10');
});

test('falling short means another go in the same division', async ({ page, site }) => {
  await startSeason(page, site);
  await skipMatches(page, Array(12).fill(5));
  await expect(page.getByRole('heading', { name: 'Season over' })).toBeVisible();
  await expect(page.locator('#new-season-text')).toHaveText(
    /^You finished \d+th\. You stay in the County League for another go\.$/);
  await page.getByRole('button', { name: 'Start Season 2' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 2, County League');
});

test('the table follows the results, and earlier seasons can still be seen', async ({ page, site }) => {
  await startSeason(page, site);
  await skipMatches(page, [10, 10]);
  await expect(page.locator('#season-position')).toContainText('in the table');
  await tab(page, 'Table').click();
  const rows = page.locator('#table-rows tr');
  await expect(rows).toHaveCount(13);
  await expect(page.locator('#table-rows .own')).toContainText('Harbour Rovers');
  await expect(page.locator('#table-rows .own .points')).toHaveText('6');
  await expect(page.locator('#table-rows .zone-up')).toHaveCount(3);
  await expect(page.locator('#table-rows .zone-down')).toHaveCount(0);
  await expect(page.locator('#latest-scores')).toContainText('Harbour Rovers5-0');
  await expect(page.locator('#table-picker')).toBeHidden();

  await skipMatches(page, Array(12).fill(10));
  await expect(page.getByRole('heading', { name: 'Champions!' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Season 2' }).click();
  await tab(page, 'Table').click();
  await expect(page.locator('#table-name')).toHaveText('Season 2, Regional League');
  await expect(page.locator('#table-rows .zone-down')).toHaveCount(3);
  // A long name must wrap or fit, never push the table off the side.
  expect(await page.evaluate(() => {
    const table = document.querySelector('.league');
    return table.getBoundingClientRect().right <= table.closest('.panel').getBoundingClientRect().right;
  })).toBe(true);
  await page.getByLabel('Season').selectOption({ label: 'Season 1, County League' });
  await expect(page.locator('#table-news')).toHaveText('You won the County League and went up!');
  await expect(rows.first()).toContainText('Harbour Rovers');

  await tab(page, 'Club').click();
  await page.getByRole('button', { name: 'Rename club' }).click();
  await page.getByLabel('Club name').fill('Quayside Town');
  await page.getByRole('button', { name: 'Save name' }).click();
  await tab(page, 'Table').click();
  await expect(rows.first()).toContainText('Quayside Town');
});

test('finishing in the bottom three means going down', async ({ page, site }) => {
  await startSeason(page, site);
  await skipMatches(page, Array(12).fill(10));
  await page.getByRole('button', { name: 'Start Season 2' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 2, Regional League');
  await skipMatches(page, Array(12).fill(0));
  await expect(page.getByRole('heading', { name: 'Relegated' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Season 3' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 3, County League');
});

test('progress from version 0.8 carries over to the table and the new rules', async ({ page, site }) => {
  await startSeason(page, site);
  // Season 1 won promotion and Season 2 was under way, saved without the relegation rule.
  await skipMatches(page, [7, 8, 9, 10, 7, 7, 5, 6, 5, 6, 4, 0]);
  await page.getByRole('button', { name: 'Start Season 2' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 2, Regional League');
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('up-the-leagues');
    request.onerror = reject;
    request.onsuccess = () => {
      const transaction = request.result.transaction('seasons', 'readwrite');
      const seasons = transaction.objectStore('seasons');
      const all = seasons.getAll();
      all.onsuccess = () => all.result.forEach(({ relegation, ...season }) => seasons.put(season));
      transaction.oncomplete = () => { request.result.close(); resolve(); };
    };
  }));
  await skipMatches(page, Array(12).fill(0));
  await expect(page.getByRole('heading', { name: 'Season over' })).toBeVisible();
  await tab(page, 'Table').click();
  await expect(page.locator('#key-down')).toBeHidden();
  await page.getByLabel('Season').selectOption({ label: 'Season 1, County League' });
  await expect(page.locator('#table-rows .own .points')).toHaveText('22');
  await expect(page.locator('#table-news')).toContainText('went up');
  await tab(page, 'Club').click();
  await page.getByRole('button', { name: 'Start Season 3' }).click();
  await expect(page.locator('#season-name')).toHaveText('Season 3, Regional League');
});

test('one friendly a season, with no points', async ({ page, site }) => {
  await startSeason(page, site);
  await expect(page.locator('#friendly-match')).toContainText('Football history');
  await page.getByRole('button', { name: 'Play the friendly' }).click();
  await expect(page.locator('#match-subject')).toHaveText('Friendly: Football history');
  await page.locator('.option').nth(await findOption(page, true)).click();
  await page.locator('#continue').click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await expect(page.locator('#next-title')).toHaveText('Friendly in progress');
  await expect(page.locator('#friendly')).toBeHidden();

  await page.getByRole('button', { name: 'Carry on' }).click();
  await playMatch(page, { from: 2 });
  await expect(page.locator('#result-points')).toHaveText('It was a friendly, so there are no points.');
  await page.getByRole('button', { name: 'Back to the club' }).click();
  await expect(page.locator('#season-points')).toHaveText('0 points from 0 of 12 matches');
  await expect(page.locator('#next-title')).toHaveText('Match 1 of 12');
  await expect(page.locator('#friendly')).toBeHidden();
});

test('fixtures and squad keep up with the results', async ({ page, site }) => {
  await kickOff(page, site);
  await expect(page.getByRole('navigation')).toBeHidden();
  await playMatch(page, { right: (number) => number > 3 });
  await page.getByRole('button', { name: 'Back to the club' }).click();

  await tab(page, 'Fixtures').click();
  const fixtures = page.locator('#fixture-list li');
  await expect(fixtures).toHaveCount(12);
  await expect(fixtures.nth(0)).toContainText('German');
  await expect(fixtures.nth(0)).toContainText('Won 2-1');
  await expect(fixtures.nth(0)).toContainText('3 points');
  await expect(fixtures.nth(1)).toContainText('Next');

  await tab(page, 'Squad').click();
  await expect(page.locator('#pitch li')).toHaveCount(11);
  // Seven right in an easy match and three wrong.
  await expect(page.locator('#pitch li').filter({ hasText: 'German' })).toContainText('54');
  await expect(page.locator('#pitch li').filter({ hasText: 'Maths' })).toContainText('50');

  for (const name of ['Squad', 'Fixtures', 'Table', 'Club']) {
    await tab(page, name).click();
    expect(await page.evaluate(() => {
      const content = document.querySelector('.content');
      return content.scrollWidth <= content.clientWidth;
    })).toBe(true);
  }
});

test('starting a season in two tabs makes only one', async ({ page, context, site }) => {
  await openApp(page, site);
  await nameClub(page, 'Harbour Rovers');
  const other = await context.newPage();
  await openApp(other, site);
  // Both tabs must have loaded, or the second one just finds the season already started.
  await expect(other.getByRole('button', { name: 'Start Season 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Start Season 1' }).click();
  await expect(page.locator('#next-title')).toHaveText('Match 1 of 12');
  await other.getByRole('button', { name: 'Start Season 1' }).click();
  await expect(other.locator('#next-title')).toHaveText('Match 1 of 12');
  await expect(other.locator('#season-name')).toHaveText('Season 1, County League');
});

test('progress from version 0.7.0 carries over, including a match left halfway', async ({ page, site }) => {
  await page.clock.setFixedTime(new Date('2026-12-26T18:00:00'));
  await page.goto(`${site.url}icons/crest.svg`);
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('up-the-leagues', 2);
    request.onerror = reject;
    request.onupgradeneeded = () => {
      const make = (name, keyPath) => request.result.createObjectStore(name, { keyPath });
      const answers = make('answers', 'id');
      const matches = make('matches', 'id');
      make('settings', 'key').add({ key: 'club-name', value: 'Quayside Town', updatedAt: 1 });
      const id = (number) => `maths-l1-${String(number).padStart(3, '0')}`;
      const at = new Date('2026-12-24T18:00:00').getTime();
      const base = { subject: 'maths', difficulty: 'easy', level: 1, opponent: 'Old Quarry', rematchIds: [], variantIds: [], startedAt: at, updatedAt: at };
      const ids = Array.from({ length: 10 }, (_, index) => id(index + 1));
      matches.add({ ...base, id: 'done', fixture: 0, questionIds: ids, finishedAt: at, score: 9 });
      ids.forEach((questionId, index) => answers.add({
        id: `done:${questionId}`, questionId, matchId: 'done', mode: 'match', answeredAt: at + index, correct: index > 0,
      }));
      matches.add({
        ...base, id: 'open', fixture: 1, finishedAt: null, score: null,
        questionIds: Array.from({ length: 10 }, (_, index) => id(index + 11)),
      });
      answers.add({ id: `open:${id(11)}`, questionId: id(11), matchId: 'open', mode: 'match', answeredAt: at + 99, correct: true });
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
  }));

  await openApp(page, site);
  await expect(page.getByRole('heading', { name: 'Quayside Town' })).toBeVisible();
  await expect(page.locator('#training-status')).toContainText('1 rematch ready');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await playMatch(page, { from: 2 });
  await expect(page.locator('#result-points')).toContainText('friendly');
  await page.getByRole('button', { name: 'Back to the club' }).click();

  await page.clock.setFixedTime(new Date('2026-12-26T18:05:00'));
  await page.getByRole('button', { name: 'Start Season 1' }).click();
  await expect(page.locator('#season-points')).toHaveText('0 points from 0 of 12 matches');
  await expect(page.locator('#training-status')).toContainText('1 rematch ready');
  await tab(page, 'Squad').click();
  await expect(page.locator('#pitch li').filter({ hasText: 'Maths' })).toContainText('50');
});
