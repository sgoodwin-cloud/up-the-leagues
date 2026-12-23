import { test as base, expect } from '@playwright/test';
import { startServer } from '../../tools/serve.mjs';

// Each test gets its own server, so its own web address and empty storage.
// Set site.version to publish a new version part-way through a test.
export const test = base.extend({
  site: async ({}, use) => {
    const site = { version: null };
    const server = await startServer({
      change: (file, body) =>
        site.version && ['sw.js', 'js/version.js'].includes(file)
          ? body.toString().replace(/VERSION = '[^']+'/, `VERSION = '${site.version}'`)
          : body,
    });
    site.url = server.url;
    await use(site);
    await server.close();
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
