import { createRequire } from 'node:module';
import { expect } from '@playwright/test';
import { handleOverlays, test } from './fixtures.js';

const require = createRequire(import.meta.url);
const vitestAxeEntry = require.resolve('vitest-axe');
const axeRequire = createRequire(vitestAxeEntry);
const axePath = axeRequire.resolve('axe-core/axe.min.js');

test.describe.configure({ timeout: 90_000 });

async function scanForSevereViolations(page, context) {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => window.axe.run(document, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'],
    },
  }));
  const severe = results.violations
    .filter(({ impact }) => impact === 'critical' || impact === 'serious')
    .map(({ id, impact, help, nodes }) => ({
      id,
      impact,
      help,
      targets: nodes.map((node) => node.target),
    }));
  expect(severe, `${context} critical/serious axe violations`).toEqual([]);
}

for (const route of ['/', '/login', '/signup']) {
  test(`${route} has no critical or serious axe violations`, async ({ page }) => {
    await page.goto(route);
    await handleOverlays(page);
    await scanForSevereViolations(page, route);
  });
}

test('authenticated navigation and upload have no critical or serious axe violations', async ({ authenticatedPage }) => {
  await authenticatedPage.goto('/upload');
  await handleOverlays(authenticatedPage);
  await scanForSevereViolations(authenticatedPage, '/upload with desktop navigation');

  await authenticatedPage.getByRole('button', { name: 'Account and more' }).click();
  const desktopMore = authenticatedPage.getByRole('dialog', { name: 'Account and more' });
  await expect(desktopMore).toBeVisible();
  await desktopMore.getByRole('menuitem', { name: 'Dark mode' }).click();
  await expect(authenticatedPage.locator('html')).toHaveAttribute('data-actual-theme', 'dark');
  await authenticatedPage.keyboard.press('Escape');
  await scanForSevereViolations(authenticatedPage, '/upload with dark desktop navigation');

  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await handleOverlays(authenticatedPage);
  await expect(authenticatedPage.getByRole('button', { name: 'Account and more' })).toBeVisible();
  await authenticatedPage.getByRole('button', { name: 'Account and more' }).click();
  await expect(authenticatedPage.getByRole('dialog', { name: 'Account and more' })).toBeVisible();
  await scanForSevereViolations(authenticatedPage, '/upload with mobile navigation dialog');

  await authenticatedPage.keyboard.press('Escape');
  await authenticatedPage.setViewportSize({ width: 1280, height: 900 });
  await handleOverlays(authenticatedPage);
});
