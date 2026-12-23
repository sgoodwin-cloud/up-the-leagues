import { readFile } from 'node:fs/promises';
import { expect, findOption, kickOff, openApp, playMatch, test } from './fixtures.mjs';

async function saveBackup(page) {
  // Playwright's phone can't open the iPhone share sheet, so use a download.
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save a backup' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^up-the-leagues-backup-\d{4}-\d\d-\d\d\.json$/);
  await expect(page.locator('#backup-status')).toContainText('Backup saved');
  return readFile(await download.path());
}

const loadBackup = (page, buffer) => page.locator('#backup-file')
  .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer });

test('a backup moves everything to another device, and loading it twice is harmless', async ({ page, browser, site }) => {
  await kickOff(page, site);
  await playMatch(page, { right: (number) => number > 2 });
  await page.getByRole('button', { name: 'Back to the club' }).click();
  // Leave the second match after one answer.
  await page.getByRole('button', { name: 'Kick off' }).click();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 10');
  await page.locator('.option').nth(await findOption(page, true)).click();
  await page.locator('#continue').click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  const backup = await saveBackup(page);

  const device = await browser.newContext();
  const other = await device.newPage();
  await openApp(other, site);
  await loadBackup(other, backup);
  await expect(other.locator('#backup-status')).toHaveText('Backup loaded. 11 new answers added.');
  await expect(other.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(other.locator('#last-match')).toContainText('Won 3-1');
  await expect(other.locator('#training-status')).toContainText('2 rematches to come');

  await loadBackup(other, backup);
  await expect(other.locator('#backup-status')).toHaveText('Backup loaded. There were no new answers in it.');
  await other.reload();
  await other.getByRole('button', { name: 'Carry on' }).click();
  await expect(other.locator('#match-count')).toHaveText('Question 2 of 10');
  await device.close();
});

test('a bad file is refused and changes nothing', async ({ page, site }) => {
  await kickOff(page, site);
  await page.getByRole('button', { name: 'Leave match' }).click();
  await loadBackup(page, Buffer.from('{"holiday":"photos"}'));
  await expect(page.locator('#backup-status')).toContainText("isn't an Up the Leagues backup");
  await expect(page.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Carry on' })).toBeVisible();
});

test('the backup reminder appears after a week and goes once saved', async ({ page, site }) => {
  await page.clock.setFixedTime(new Date('2026-12-23T18:00:00'));
  await kickOff(page, site);
  await page.locator('.option').first().click();
  await expect(page.locator('#feedback')).toBeVisible();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await expect(page.locator('#backup-due')).toBeHidden();
  await page.clock.setFixedTime(new Date('2026-12-30T18:00:00'));
  await page.reload();
  await expect(page.locator('#backup-due')).toBeVisible();
  await saveBackup(page);
  await expect(page.locator('#backup-due')).toBeHidden();
});
