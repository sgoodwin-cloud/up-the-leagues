import { expect, findOption, kickOff, openApp, test } from './fixtures.mjs';

const press = (page, isMobile, locator) => (isMobile ? locator.tap() : locator.click());

test('a full match by mouse or touch, with feedback, result and scoreline', async ({ page, site, isMobile }) => {
  await kickOff(page, site);
  for (let number = 1; number <= 10; number += 1) {
    await expect(page.locator('#match-count')).toHaveText(`Question ${number} of 10`);
    const right = number > 2;
    await press(page, isMobile, page.locator('.option').nth(await findOption(page, right)));
    await expect(page.locator('#verdict')).toContainText(right ? 'Right!' : 'Not this time');
    await expect(page.locator('#explanation')).not.toBeEmpty();
    await expect(page.locator('.option.right')).toHaveCount(1);
    await expect(page.locator('.option.wrong')).toHaveCount(right ? 0 : 1);
    await expect(page.locator('#continue')).toBeInViewport();
    await press(page, isMobile, page.locator('#continue'));
  }
  await expect(page.locator('#result-title')).toHaveText('You win!');
  await expect(page.locator('#result-line')).toHaveText('3-1');
  await expect(page.locator('#result-score')).toHaveText('8 out of 10 right');
  await expect(page.locator('#result-points')).toHaveText('3 points');

  await page.getByRole('button', { name: 'Back to the club' }).click();
  await expect(page.locator('#last-match')).toContainText('Won 3-1');
  // Finished for good: the next match is a different one, even after reopening.
  await expect(page.locator('#next-title')).toHaveText('Match 2 of 12');
  await expect(page.locator('#next-subject')).toHaveText('Premier League');
  await page.reload();
  await expect(page.locator('#next-subject')).toHaveText('Premier League');
});

test('a full match by keyboard alone', async ({ page, site, isMobile }) => {
  test.skip(isMobile, 'Keyboard is for computers');
  await kickOff(page, site);
  for (let number = 1; number <= 10; number += 1) {
    await expect(page.locator('#match-count')).toHaveText(`Question ${number} of 10`);
    await page.keyboard.press(String((await findOption(page, false)) + 1));
    await expect(page.locator('#feedback')).toBeVisible();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#result-title')).toHaveText('Defeat');
  await expect(page.locator('#result-line')).toHaveText('0-3');
  await page.keyboard.press('Enter');
  await expect(page.locator('#last-match')).toContainText('Lost 0-3');
});

test('holding Enter down does not skip the explanation', async ({ page, site, isMobile }) => {
  test.skip(isMobile, 'Keyboard is for computers');
  await kickOff(page, site);
  await page.locator('.option').first().focus();
  await page.keyboard.down('Enter');
  await expect(page.locator('#feedback')).toBeVisible();
  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(page.locator('#feedback')).toBeVisible();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 10');
});

test('leaving halfway keeps the place, even after closing the page', async ({ page, context, site }) => {
  await kickOff(page, site);
  await page.locator('.option').nth(await findOption(page, true)).click();
  await page.locator('#continue').click();
  await expect(page.locator('#match-count')).toHaveText('Question 2 of 10');
  const question = await page.locator('#question').textContent();

  await page.getByRole('button', { name: 'Leave match' }).click();
  await expect(page.locator('#next-title')).toHaveText('Match in progress');
  await page.close();

  const reopened = await context.newPage();
  await openApp(reopened, site);
  await reopened.getByRole('button', { name: 'Carry on' }).click();
  await expect(reopened.locator('#match-count')).toHaveText('Question 2 of 10');
  await expect(reopened.locator('#match-score')).toHaveText('1 right so far');
  await expect(reopened.locator('#question')).toHaveText(question);
});

test('a question answered in one tab cannot be answered again in another', async ({ page, context, site }) => {
  await kickOff(page, site);
  const other = await context.newPage();
  await openApp(other, site);
  await other.getByRole('button', { name: 'Carry on' }).click();
  await expect(other.locator('#match-count')).toHaveText('Question 1 of 10');

  await page.locator('.option').first().click();
  await expect(page.locator('#feedback')).toBeVisible();
  await other.locator('.option').first().click();
  await expect(other.locator('#match-count')).toHaveText('Question 2 of 10');
});

test('hints appear only when asked for', async ({ page, site }) => {
  await kickOff(page, site);
  for (let number = 1; !(await page.locator('#show-hint').isVisible()); number += 1) {
    await page.locator('.option').first().click();
    await page.locator('#continue').click();
    await expect(page.locator('#match-count')).toHaveText(`Question ${number + 1} of 10`);
  }
  await expect(page.locator('#hint')).toBeHidden();
  await page.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.locator('#hint')).not.toBeEmpty();
});

test('a club made in version 0.2.0 carries over', async ({ page, site }) => {
  await page.goto(`${site.url}icons/crest.svg`);
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('up-the-leagues', 1);
    request.onerror = reject;
    request.onupgradeneeded = () => {
      request.result.createObjectStore('answers', { keyPath: 'id' });
      request.result.createObjectStore('settings', { keyPath: 'key' })
        .add({ key: 'club-name', value: 'Quayside Town', updatedAt: 1 });
    };
    request.onsuccess = () => { request.result.close(); resolve(); };
  }));
  await openApp(page, site);
  await expect(page.getByRole('heading', { name: 'Quayside Town' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Season 1' })).toBeVisible();
});
