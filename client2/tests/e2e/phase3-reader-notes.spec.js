import { createRequire } from 'node:module';
import { expect } from '@playwright/test';
import { test } from './fixtures.js';

const require = createRequire(import.meta.url);
const vitestAxeEntry = require.resolve('vitest-axe');
const axeRequire = createRequire(vitestAxeEntry);
const axePath = axeRequire.resolve('axe-core/axe.min.js');

const book = {
  id: 'phase3-book',
  title: 'The Reader Workspace',
  author: 'ShelfQuest Tester',
  format: 'pdf',
  file_url: 'https://example.test/phase3-book.pdf',
};

async function installPhase3Responses(page) {
  await page.route('**/books/phase3-book', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(book),
  }));
  await page.route('https://example.test/phase3-book.pdf', (route) => route.abort());
  await page.route('**/api/clippings', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([{ id: 'clip-1', title: 'A useful article', selected_text: 'A clipped idea', site_name: 'Example', url: 'https://example.com/article', created_at: '2026-08-20T00:00:00.000Z' }]),
  }));
  await page.route('http://localhost:5000/notes', async (route) => {
    if (route.request().method() === 'POST') return route.abort();
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ id: 'note-1', title: 'A linked note', content: 'Remember this passage', book_id: 'phase3-book', page: 7, book: { id: 'phase3-book', title: book.title }, created_at: '2026-08-20T00:00:00.000Z' }]),
    });
  });
}

async function expectNoSeriousAxeViolations(page, context) {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => window.axe.run(document, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
  }));
  const severe = results.violations
    .filter(({ impact }) => impact === 'critical' || impact === 'serious')
    .map(({ id, impact, help, nodes }) => ({ id, impact, help, targets: nodes.map((node) => node.target) }));
  expect(severe, `${context} critical/serious axe violations`).toEqual([]);
}

test.describe.configure({ timeout: 90_000 });

test('mobile reader note sheet exposes three states, safe controls, offline status, and focus restoration', async ({ authenticatedPage }) => {
  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await installPhase3Responses(authenticatedPage);
  await authenticatedPage.goto('/reading/phase3-book?page=7');

  const notesButton = authenticatedPage.getByRole('button', { name: 'Notes' });
  await expect(notesButton).toBeVisible();
  await notesButton.click();

  const workspace = authenticatedPage.getByTestId('reader-notes-workspace');
  await expect(workspace).toBeVisible();
  await expect(workspace).toContainText('Page 7');
  await expect(workspace).toHaveClass(/is-half/);
  await workspace.getByRole('button', { name: 'Expand note sheet' }).click();
  await expect(workspace).toHaveClass(/is-full/);
  await workspace.getByRole('textbox', { name: 'Note', exact: true }).fill('This note must survive offline.');
  await workspace.getByRole('button', { name: 'Save note' }).click();
  await expect(workspace.getByRole('status')).toContainText('Saved on this device');

  const saveBox = await workspace.getByRole('button', { name: 'Save note' }).boundingBox();
  expect(saveBox?.y).toBeGreaterThanOrEqual(0);
  expect((saveBox?.y || 0) + (saveBox?.height || 0)).toBeLessThanOrEqual(844);

  await authenticatedPage.keyboard.press('Escape');
  await expect(workspace).toBeHidden();
  await expect(notesButton).toBeFocused();

  const dimensions = await authenticatedPage.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport + 1);
});

test('Notes hub treats Clippings as a filter and links a note to its source', async ({ authenticatedPage }) => {
  await installPhase3Responses(authenticatedPage);
  await authenticatedPage.goto('/notes');

  await expect(authenticatedPage.getByRole('heading', { name: 'Notes', level: 1 })).toBeVisible();
  const source = authenticatedPage.getByRole('button', { name: 'Open in reader' });
  await expect(source).toBeVisible();
  await source.click();
  await expect(authenticatedPage).toHaveURL(/\/reading\/phase3-book\?page=7$/);

  await authenticatedPage.goto('/clippings');
  await expect(authenticatedPage).toHaveURL(/\/notes\?filter=clippings$/);
  await expect(authenticatedPage.getByRole('button', { name: 'Clippings' })).toHaveAttribute('aria-pressed', 'true');
  await expect(authenticatedPage.getByText('A useful article')).toBeVisible();
});

test('Phase 3 Notes hub and reader workspace have no serious accessibility violations', async ({ authenticatedPage }) => {
  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await installPhase3Responses(authenticatedPage);
  await authenticatedPage.goto('/notes');
  await expectNoSeriousAxeViolations(authenticatedPage, 'Phase 3 Notes hub');

  await authenticatedPage.goto('/reading/phase3-book?page=7');
  await authenticatedPage.getByRole('button', { name: 'Notes' }).click();
  await expectNoSeriousAxeViolations(authenticatedPage, 'Phase 3 reader Notes workspace');
});
