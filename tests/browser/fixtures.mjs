import { readFileSync, readdirSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';
import { startServer } from '../../tools/serve.mjs';
import { startCloud } from '../helpers/cloud.mjs';

// Each test gets its own server, so its own web address and empty storage.
// Set site.version to publish a new version part-way through a test.
export const test = base.extend({
  site: async ({}, use) => {
    const site = { version: null };
    const server = await startServer({
      change: (file, body) => {
        if (file === 'js/online-config.js') {
          return body.toString().replace(/ONLINE_URL = '[^']+'/, `ONLINE_URL = '${site.cloud?.url ?? 'http://localhost:1'}'`);
        }
        return site.version && ['sw.js', 'js/version.js'].includes(file)
          ? body.toString().replace(/VERSION = '[^']+'/, `VERSION = '${site.version}'`)
          : body;
      },
    });
    site.url = server.url;
    await use(site);
    await server.close();
  },
});

// The same, with an online copy to sign in to.
export const onlineTest = test.extend({
  cloud: async ({ site }, use) => {
    const cloud = await startCloud();
    site.cloud = cloud;
    await use(cloud);
    await cloud.close();
  },
});

export { expect };

export async function openApp(page, site) {
  await page.goto(site.url);
  await expect(page.locator('#offline-status')).toContainText('works offline');
}

export async function nameClub(page, name) {
  await page.getByLabel('Club name').fill(name);
  await page.getByRole('button', { name: 'Start the club' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

const packs = new URL('../../packs/', import.meta.url);
// Every right answer, by wording. A question and its variant can share a wording.
const ANSWERS = new Map();
for (const file of readdirSync(packs).filter((name) => name !== 'index.json')) {
  for (const question of JSON.parse(readFileSync(new URL(file, packs), 'utf8'))) {
    for (const { question: wording, answer } of [question, question.variant ?? question]) {
      ANSWERS.set(wording, [...(ANSWERS.get(wording) ?? []), answer]);
    }
  }
}

// Names the club and starts the first season. Its first three matches are
// German, Premier League and maths.
export async function startSeason(page, site) {
  await openApp(page, site);
  await nameClub(page, 'Harbour Rovers');
  await page.getByRole('button', { name: 'Start Season 1' }).click();
  await expect(page.locator('#next-title')).toHaveText('Match 1 of 12');
}

export async function kickOff(page, site) {
  await startSeason(page, site);
  await page.getByRole('button', { name: 'Kick off' }).click();
  await expect(page.locator('#match-count')).toHaveText('Question 1 of 10');
}

// Finds the option for the question on screen, right or wrong.
export async function findOption(page, right) {
  // Reopening a match shuffles the options again, so don't read the old ones
  // while the screen is still hidden.
  await expect(page.locator('#question')).toBeVisible();
  const answers = ANSWERS.get(await page.locator('#question').textContent());
  const options = await page.locator('.option').evaluateAll((all) => all.map((b) => b.dataset.option));
  return options.findIndex((option) => answers.includes(option) === right);
}

// Plays to the end of a match. onAnswer runs while each explanation is showing.
export async function playMatch(page, { from = 1, right = () => true, onAnswer } = {}) {
  for (let number = from; number <= 10; number += 1) {
    await expect(page.locator('#match-count')).toHaveText(`Question ${number} of 10`);
    await page.locator('.option').nth(await findOption(page, right(number))).click();
    await expect(page.locator('#feedback')).toBeVisible();
    await onAnswer?.(number);
    await page.locator('#continue').click();
  }
  await expect(page.locator('#result')).toBeVisible();
}
