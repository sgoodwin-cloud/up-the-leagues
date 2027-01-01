import { expect, nameClub, openApp, startSeason, test } from './fixtures.mjs';

test('a first visit loads the questions and offers no update', async ({ page, site }) => {
  await openApp(page, site);
  await expect(page.locator('#question-count')).toHaveText(/^\d+ questions loaded$/);
  await expect(page.locator('#update-bar')).toBeHidden();
  await page.getByRole('button', { name: 'Check for update' }).click();
  await expect(page.locator('#update-status')).toHaveText("You're up to date.");
});

test('works offline after the first visit', async ({ page, context, site }) => {
  await openApp(page, site);
  await nameClub(page, 'Harbour Rovers');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(page.locator('#question-count')).toHaveText(/^\d+ questions loaded$/);
  await expect.poll(() => page.locator('#ground').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Check for update' }).click();
  await expect(page.locator('#update-status')).toContainText("Can't check");
});

test('updates when asked, keeping saved data and other apps\' files', async ({ page, site }) => {
  await openApp(page, site);
  await nameClub(page, 'Harbour Rovers');
  await page.evaluate(() => caches.open('another-app-v1'));

  site.version = '99.0.0';
  await page.getByRole('button', { name: 'Check for update' }).click();
  await expect(page.locator('#update-bar')).toBeVisible();
  await expect(page.locator('#version')).not.toHaveText('Version 99.0.0');

  await page.getByRole('button', { name: 'Update', exact: true }).click();
  await expect(page.locator('#version')).toHaveText('Version 99.0.0');
  await expect(page.locator('#update-bar')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).sort()))
    .toEqual(['another-app-v1', 'up-the-leagues-99.0.0']);
});

test('nothing runs off the side of the screen', async ({ page, site }) => {
  await openApp(page, site);
  await nameClub(page, 'W'.repeat(24));
  expect(await page.evaluate(() => {
    const content = document.querySelector('.content');
    return content.scrollWidth <= content.clientWidth;
  })).toBe(true);
});

test('the next match is in view under the ground on a short computer screen', async ({ page, site, isMobile }) => {
  test.skip(isMobile, 'Phones put the season above the match');
  await page.setViewportSize({ width: 1280, height: 650 });
  await startSeason(page, site);
  await expect(page.locator('#kick-off')).toBeInViewport({ ratio: 1 });
  const [cover, card] = await Promise.all(['.cover', '#club'].map((name) => page.locator(name).boundingBox()));
  expect(card.width - cover.width).toBeLessThan(3);
});
