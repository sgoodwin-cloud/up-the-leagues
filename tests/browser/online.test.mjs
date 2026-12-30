import { PASSWORD } from '../helpers/cloud.mjs';
import { PLAYER } from '../helpers/database.mjs';
import { expect, findOption, nameClub, onlineTest as test, openApp, playMatch, startSeason } from './fixtures.mjs';

const saved = (page) => expect(page.locator('#online-state')).toHaveText('Saved online');

async function signIn(page, { email = 'player@example.com', password = PASSWORD } = {}) {
  await page.locator('#sign-in-open').click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.locator('#sign-in').click();
}

async function newDevice(browser, site) {
  const device = await browser.newContext();
  const page = await device.newPage();
  await openApp(page, site);
  return page;
}

// Plays the next match, getting the first few questions wrong.
async function playNext(page, wrong = 0) {
  await page.getByRole('button', { name: 'Kick off' }).click();
  await playMatch(page, { right: (number) => number > wrong });
  await page.getByRole('button', { name: 'Back to the club' }).click();
}

const reopen = async (page) => {
  await page.reload();
  await expect(page.locator('#question-count')).toContainText('questions loaded');
};

test('a match on one device shows up on the other, both ways', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await playNext(page, 2);
  await signIn(page);
  await saved(page);

  const phone = await newDevice(browser, site);
  await signIn(phone);
  await expect(phone.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(phone.locator('#last-match')).toContainText('Won 3-1');
  await expect(phone.locator('#next-title')).toHaveText('Match 2 of 12');
  await expect(phone.locator('#training-status')).toContainText('2 rematches to come');
  await saved(phone);

  await playNext(phone);
  await saved(phone);
  await reopen(page);
  await expect(page.locator('#next-title')).toHaveText('Match 3 of 12');
  await expect(page.locator('#season-points')).toContainText('6 points');
});

test('a match left halfway can be finished on the other device', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await page.getByRole('button', { name: 'Kick off' }).click();
  for (const number of [1, 2, 3]) {
    await expect(page.locator('#match-count')).toHaveText(`Question ${number} of 10`);
    await page.locator('.option').nth(await findOption(page, true)).click();
    await page.locator('#continue').click();
  }
  await page.getByRole('button', { name: 'Leave match' }).click();
  await saved(page);

  const phone = await newDevice(browser, site);
  await signIn(phone);
  await phone.getByRole('button', { name: 'Carry on' }).click();
  await playMatch(phone, { from: 4 });
  await phone.getByRole('button', { name: 'Back to the club' }).click();
  await saved(phone);

  // The computer still offers the match, but checks before opening it.
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect(page.locator('#home-news')).toContainText('played on another device');
  await expect(page.locator('#next-title')).toHaveText('Match 2 of 12');
});

test('matches played offline go online later, and the first finish counts', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await saved(page);
  const phone = await newDevice(browser, site);
  await signIn(phone);
  await expect(phone.locator('#next-title')).toHaveText('Match 1 of 12');

  // Both play match 1 with no connection. The computer wins it first.
  cloud.down = true;
  await playNext(page);
  await expect(page.locator('#online-state')).toContainText("Can't save online at the moment.");
  await playNext(phone, 8);
  await expect(phone.locator('#last-match')).toContainText('Lost');

  // The one that finished second gets there first.
  cloud.down = false;
  await reopen(phone);
  await saved(phone);
  await reopen(page);
  await saved(page);
  await reopen(phone);
  for (const device of [page, phone]) {
    await expect(device.locator('#season-points')).toContainText('3 points from 1 of 12');
    await expect(device.locator('#training-status')).toContainText('8 rematches to come');
  }
});

test('the same question answered on two devices settles on one answer and one score', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await page.getByRole('button', { name: 'Kick off' }).click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await saved(page);
  const phone = await newDevice(browser, site);
  await signIn(phone);
  await expect(phone.getByRole('button', { name: 'Carry on' })).toBeVisible();

  await phone.context().setOffline(true);
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.locator('.option').nth(await findOption(page, false)).click();
  await expect(page.locator('#verdict')).toContainText('Not this time');
  await phone.getByRole('button', { name: 'Carry on' }).click();
  await playMatch(phone);
  await expect(phone.locator('#result-score')).toHaveText('10 out of 10 right');
  await phone.getByRole('button', { name: 'Back to the club' }).click();

  // The wrong answer gets there first, so it stands.
  await page.getByRole('button', { name: 'Leave match' }).click();
  await saved(page);
  await phone.context().setOffline(false);
  await reopen(phone);
  await saved(phone);
  await reopen(page);
  for (const device of [page, phone]) await expect(device.locator('#last-match')).toContainText('Won 4-1');
});

test('deleting the app loses nothing once it is saved online', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await playNext(page);
  await saved(page);
  await page.context().close();

  const again = await newDevice(browser, site);
  await expect(again.getByLabel('Club name')).toBeVisible();
  await signIn(again);
  await expect(again.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(again.locator('#season-points')).toContainText('3 points from 1 of 12');
});

test('two different clubs: the player chooses, and the old one can still be saved', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await playNext(page);
  await saved(page);

  const phone = await newDevice(browser, site);
  await nameClub(phone, 'Quayside Town');
  await phone.getByRole('button', { name: 'Start Season 1' }).click();
  await playNext(phone, 8);
  await signIn(phone);
  await expect(phone.locator('#club-choice')).toBeVisible();
  await expect(phone.locator('#club-online')).toContainText('Harbour Rovers');
  await expect(phone.locator('#club-here')).toContainText('Quayside Town');
  expect(await phone.locator('#club-choice').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);

  // Backing out changes nothing.
  await phone.locator('#club-choice').getByRole('button', { name: 'Cancel' }).click();
  await expect(phone.getByRole('heading', { name: 'Quayside Town' })).toBeVisible();
  await phone.locator('#sign-in').click();
  await phone.getByRole('button', { name: 'Use the online club' }).click();
  await expect(phone.getByRole('heading', { name: 'Harbour Rovers' })).toBeVisible();
  await expect(phone.locator('#season-points')).toContainText('3 points from 1 of 12');
  await phone.evaluate(() => { navigator.canShare = undefined; });
  const [download] = await Promise.all([
    phone.waitForEvent('download'),
    phone.getByRole('button', { name: 'Save it as a file' }).click(),
  ]);
  expect(download.suggestedFilename()).toContain('old-club');
  // The online club is untouched by the other one.
  const names = await cloud.db.as(PLAYER, `select data ->> 'value' as name from up_the_leagues.records where id = 'club-name'`);
  expect(names).toEqual([{ name: 'Harbour Rovers' }]);
});

test('two different clubs can be combined', async ({ page, browser, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await playNext(page, 1);
  await saved(page);
  const phone = await newDevice(browser, site);
  await nameClub(phone, 'Quayside Town');
  await phone.getByRole('button', { name: 'Start Season 1' }).click();
  await playNext(phone, 8);
  await signIn(phone);
  await phone.getByRole('button', { name: 'Combine them' }).click();
  await saved(phone);
  await expect(phone.locator('#season-points')).toContainText('3 points from 1 of 12');
});

test('the wrong password, and a login for another app, are refused', async ({ page, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page, { password: 'wrong' });
  await expect(page.locator('#sign-in-error')).toContainText("isn't right");
  await page.getByLabel('Email').fill('outsider@example.com');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.locator('#sign-in').click();
  await expect(page.locator('#sign-in-error')).toContainText("isn't set up for this game");
  await expect(page.locator('#next-title')).toHaveText('Match 1 of 12');
});

test('the sign-in renews itself, and asks again if it was ended', async ({ page, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await saved(page);
  cloud.endPasses();
  await playNext(page);
  await saved(page);
  cloud.endSessions();
  await reopen(page);
  await expect(page.locator('#online-state')).toContainText('has been signed out');
  await playNext(page);
  // The same login carries on without any questions.
  await signIn(page);
  await saved(page);
  const [{ count }] = await cloud.db.as(PLAYER, `select count(*)::int as count from up_the_leagues.records where kind = 'answers'`);
  expect(count).toBe(20);
});

test('a slow connection never holds up a match for long', async ({ page, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await saved(page);
  cloud.delay = 10_000;
  await page.getByRole('button', { name: 'Kick off' }).click();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 10', { timeout: 4500 });
});

test('signing out keeps the club on the device', async ({ page, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await saved(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.locator('#sign-in-open')).toBeVisible();
  const { calls } = cloud;
  await playNext(page);
  await expect(page.locator('#next-title')).toHaveText('Match 2 of 12');
  expect(cloud.calls).toBe(calls);
});

test('backups never include the sign-in', async ({ page, site, cloud }) => {
  await startSeason(page, site);
  await signIn(page);
  await saved(page);
  const text = await page.evaluate(async () => {
    const { openStore } = await import('./js/engine/store.js');
    return JSON.stringify(await (await openStore()).allRecords());
  });
  expect(text).toContain('Harbour Rovers');
  expect(text).not.toContain('renewal-');
});
