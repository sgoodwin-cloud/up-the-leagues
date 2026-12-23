import { expect, nameClub, openApp, test } from './fixtures.mjs';

test('the club name survives closing the page, and can be changed', async ({ page, context, site }) => {
  await openApp(page, site);
  await nameClub(page, 'Harbour Rovers');
  await page.close();

  const reopened = await context.newPage();
  await openApp(reopened, site);
  await expect(reopened.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();

  await reopened.getByRole('button', { name: 'Rename club' }).click();
  await expect(reopened.getByLabel('Club name')).toHaveValue('Harbour Rovers');
  await reopened.getByLabel('Club name').fill('  Quayside   Town ');
  await reopened.getByLabel('Club name').press('Enter');
  await expect(reopened.getByRole('heading', { name: 'Quayside Town', exact: true })).toBeVisible();
  await reopened.reload();
  await expect(reopened.getByRole('heading', { name: 'Quayside Town', exact: true })).toBeVisible();
});

test('an empty club name is refused', async ({ page, site }) => {
  await openApp(page, site);
  await page.getByLabel('Club name').fill('   ');
  await page.getByRole('button', { name: 'Start the club' }).click();
  await expect(page.locator('#name-error')).toContainText('Type a name');
  await expect(page.locator('#home')).toBeHidden();
});

test('answers are saved for good and never overwritten', async ({ page, site }) => {
  await openApp(page, site);
  await page.evaluate(async () => {
    const { openStore } = await import('./js/engine/store.js');
    const store = await openStore();
    await store.addAnswer({ id: 'a1', questionId: 'maths-l1-001', correct: false });
    await store.addAnswer({ id: 'a2', questionId: 'maths-l1-001', correct: true });
  });
  await page.reload();
  const { answers, refused } = await page.evaluate(async () => {
    const { openStore } = await import('./js/engine/store.js');
    const store = await openStore();
    const refused = await store.addAnswer({ id: 'a1', correct: true }).then(() => false, () => true);
    return { answers: await store.allAnswers(), refused };
  });
  expect(refused).toBe(true);
  expect(answers.map(({ id, correct }) => [id, correct])).toEqual([['a1', false], ['a2', true]]);
});

test('says so when the browser blocks saving', async ({ page, site }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.goto(site.url);
  await expect(page.getByRole('alert').filter({ hasText: "Can't save here" })).toBeVisible();
});
