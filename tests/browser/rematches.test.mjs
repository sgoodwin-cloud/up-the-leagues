import { expect, findOption, kickOff, openApp, playMatch, test } from './fixtures.mjs';

const start = new Date('2026-12-23T18:00:00');
const later = (days) => new Date(start.getTime() + days * 86_400_000);

test('a wrong answer waits 2 days, then 14, then is mastered', async ({ page, context, site }) => {
  await page.clock.setFixedTime(start);
  await kickOff(page, site);
  await page.locator('.option').nth(await findOption(page, false)).click();
  await expect(page.locator('#rematch-news')).toHaveText("You'll get a rematch from Friday 25 December.");
  const missed = await page.locator('#question').textContent();
  await page.locator('#continue').click();
  await playMatch(page, { from: 2 });
  await expect(page.locator('#result-rematches')).toHaveText('1 question will be back for a rematch.');
  await page.getByRole('button', { name: 'Back to the club' }).click();
  await expect(page.locator('#training-status')).toHaveText('1 rematch to come, from Friday 25 December.');
  await expect(page.locator('#start-training')).toBeHidden();
  // Maths rematches never appear in the football match that comes next.
  await page.clock.setFixedTime(later(0.05));
  await page.getByRole('button', { name: 'Kick off' }).click();
  await playMatch(page, { onAnswer: () => expect(page.locator('#rematch')).toBeHidden() });
  await page.close();

  // Two days later, with the browser closed in between, it's in the next maths match.
  const second = await context.newPage();
  await second.clock.setFixedTime(later(2));
  await openApp(second, site);
  await expect(second.locator('#training-status')).toContainText('1 rematch ready');
  await second.getByRole('button', { name: 'Kick off' }).click();
  const rematches = [];
  await playMatch(second, {
    onAnswer: async () => {
      if (await second.locator('#rematch').isHidden()) return;
      rematches.push(await second.locator('#question').textContent());
      await expect(second.locator('#rematch')).toHaveText('Rematch: Maths');
      await expect(second.locator('#rematch-news')).toHaveText(
        "Rematch won. There's one last check from Friday 8 January.");
    },
  });
  expect(rematches).toEqual([missed]);
  await second.close();

  // Fourteen days after that, it's won for good in training, with different numbers.
  const third = await context.newPage();
  await third.clock.setFixedTime(later(16));
  await openApp(third, site);
  await third.getByRole('button', { name: 'Start training' }).click();
  await expect(third.locator('#match-count')).toHaveText('Question 1 of 1');
  await third.locator('.option').nth(await findOption(third, true)).click();
  await expect(third.locator('#rematch-news')).toContainText('mastered');
  await third.locator('#continue').click();
  await expect(third.locator('#result-title')).toHaveText('Training done');
  await expect(third.locator('#scoreboard')).toBeHidden();
  await third.getByRole('button', { name: 'Back to the club' }).click();
  await expect(third.locator('#mastered')).toHaveText('1 mastered so far');
  await expect(third.locator('#start-training')).toBeHidden();
});

test('leaving training keeps the rest, and training never counts as a match', async ({ page, site }) => {
  await page.clock.setFixedTime(start);
  await kickOff(page, site);
  await playMatch(page, { right: (number) => number > 3 });
  await page.getByRole('button', { name: 'Back to the club' }).click();

  await page.clock.setFixedTime(later(2));
  await page.reload();
  await page.getByRole('button', { name: 'Start training' }).click();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 3');
  await page.locator('.option').nth(await findOption(page, true)).click();
  await page.locator('#continue').click();
  await page.getByRole('button', { name: 'Leave training' }).click();
  await expect(page.locator('#training-status')).toContainText('2 rematches ready');
  await expect(page.locator('#next-title')).toHaveText('Next match');
  await expect(page.locator('#next-subject')).toHaveText('Premier League');
});

test('the final check uses the variant wording', async ({ page, site }) => {
  await page.clock.setFixedTime(later(20));
  await openApp(page, site);
  await page.evaluate(async (first) => {
    const { openStore } = await import('./js/engine/store.js');
    const store = await openStore();
    const day = 86_400_000;
    const base = { questionId: 'maths-l1-002', mode: 'match' };
    await store.setSetting('club-name', 'Harbour Rovers');
    await store.addAnswer({ ...base, id: 'a', matchId: 'a', answeredAt: first, correct: false });
    await store.addAnswer({ ...base, id: 'b', matchId: 'b', answeredAt: first + 2 * day, correct: true });
  }, start.getTime());
  await page.reload();
  await page.getByRole('button', { name: 'Start training' }).click();
  await expect(page.locator('#question')).toHaveText('What is 5 + 2 x 6?');
  await page.locator('.option', { hasText: '17' }).click();
  await expect(page.locator('#rematch-news')).toContainText('mastered');
  await expect(page.locator('#explanation')).toContainText('5 + 12 = 17');
});
