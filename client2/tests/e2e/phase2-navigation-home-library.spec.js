import { createRequire } from 'node:module';
import { expect } from '@playwright/test';
import { test } from './fixtures.js';

const require = createRequire(import.meta.url);
const vitestAxeEntry = require.resolve('vitest-axe');
const axeRequire = createRequire(vitestAxeEntry);
const axePath = axeRequire.resolve('axe-core/axe.min.js');

const activeSession = {
  book: {
    id: 'phase2-active-book',
    title: 'The Active Reading Book',
    author: 'ShelfQuest Reader',
    format: 'epub',
  },
  startTime: new Date().toISOString(),
  sessionId: 'phase2-session',
  pagesRead: 12,
  isPaused: true,
};

const libraryBooks = [
  {
    id: 'phase2-active-book',
    title: 'The Active Reading Book',
    author: 'ShelfQuest Reader',
    format: 'epub',
    progress: 42,
    is_reading: true,
    completed: false,
    last_opened: '2026-08-25T12:00:00.000Z',
  },
  {
    id: 'phase2-find-me',
    title: 'Find This Book',
    author: 'Library Tester',
    format: 'pdf',
    progress: 0,
    is_reading: false,
    completed: false,
    created_at: '2026-08-24T12:00:00.000Z',
  },
];

async function installLibraryResponse(page, books = libraryBooks) {
  await page.route('**/books?**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: books }) });
  });
  await page.route('http://localhost:5000/notes', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ notes: [] }) });
  });
}

async function installActiveSession(page) {
  await page.evaluate((session) => {
    localStorage.setItem('active_reading_session', JSON.stringify(session));
    localStorage.setItem('shelfquest_navigation_v2_acknowledged', '2026-phase-2');
  }, activeSession);
}

async function scanForSevereViolations(page, context) {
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

test('390x844 Home keeps the active book and Resume action above the fold', async ({ authenticatedPage }) => {
  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await installLibraryResponse(authenticatedPage);
  await installActiveSession(authenticatedPage);
  await authenticatedPage.goto('/home');

  const module = authenticatedPage.getByTestId('continue-reading-module');
  const resume = authenticatedPage.getByTestId('resume-reading-cta');
  await expect(module).toBeVisible();
  await expect(resume).toBeVisible();
  await expect(module).toContainText('The Active Reading Book');

  const resumeBox = await resume.boundingBox();
  expect(resumeBox?.y).toBeGreaterThanOrEqual(0);
  expect((resumeBox?.y || 0) + (resumeBox?.height || 0)).toBeLessThanOrEqual(772);
  expect(await authenticatedPage.evaluate(() => window.scrollY)).toBe(0);
});

test('contextual Reading is one action away from every other primary destination', async ({ authenticatedPage }) => {
  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await installLibraryResponse(authenticatedPage);
  await installActiveSession(authenticatedPage);

  for (const route of ['/home', '/library', '/notes', '/progress']) {
    await authenticatedPage.goto(route);
    const primary = authenticatedPage.getByRole('navigation', { name: 'Primary' });
    const reading = primary.getByRole('link', { name: 'Reading' });
    await expect(reading).toBeVisible();
    await expect(reading).toHaveAttribute('href', '/reading/phase2-active-book');
  }
});

test('legacy Phase 2 deep links preserve query strings and hashes', async ({ authenticatedPage }) => {
  await authenticatedPage.goto('/read/phase2-active-book?cfi=chapter-4#paragraph-2');
  await expect(authenticatedPage).toHaveURL(/\/reading\/phase2-active-book\?cfi=chapter-4#paragraph-2$/);

  await authenticatedPage.goto('/upload?source=notification#dropzone');
  await expect(authenticatedPage).toHaveURL(/\/library\?panel=upload&source=notification#dropzone$/);

  await authenticatedPage.goto('/collections?collection=saved#favorites');
  await expect(authenticatedPage).toHaveURL(/\/library\?view=collections&collection=saved#favorites$/);
});

test('Library search finds and opens a specified book in one action', async ({ authenticatedPage }) => {
  await installLibraryResponse(authenticatedPage);
  await authenticatedPage.goto('/library');

  await authenticatedPage.getByTestId('search-input').fill('Find This');
  await expect(authenticatedPage.getByTestId('book-phase2-find-me')).toBeVisible();
  await expect(authenticatedPage.getByTestId('book-phase2-active-book')).toBeHidden();
  await authenticatedPage.getByTestId('book-phase2-find-me-title').click();
  await expect(authenticatedPage).toHaveURL(/\/reading\/phase2-find-me$/);
});

test('empty Library onboarding and upload initiation remain inside Library', async ({ authenticatedPage }) => {
  await installLibraryResponse(authenticatedPage, []);
  await authenticatedPage.goto('/library');

  const onboarding = authenticatedPage.getByTestId('empty-library-onboarding');
  await expect(onboarding).toBeVisible();
  await onboarding.getByRole('button', { name: 'Add your first book' }).click();
  await expect(authenticatedPage).toHaveURL(/\/library\?panel=upload$/);
  await expect(authenticatedPage.getByTestId('library-upload-panel')).toBeVisible();
});

test('Home, Library, five-destination navigation, and responsive filters pass severe axe checks', async ({ authenticatedPage }) => {
  await authenticatedPage.setViewportSize({ width: 390, height: 844 });
  await installLibraryResponse(authenticatedPage);
  await installActiveSession(authenticatedPage);

  await authenticatedPage.goto('/home');
  await scanForSevereViolations(authenticatedPage, 'Phase 2 Home at 390x844');

  await authenticatedPage.goto('/library');
  await authenticatedPage.getByRole('button', { name: /^Filters/ }).click();
  await expect(authenticatedPage.getByRole('dialog', { name: 'Filter books' })).toBeVisible();
  await scanForSevereViolations(authenticatedPage, 'Phase 2 Library filter sheet at 390x844');
});

for (const width of [320, 390]) {
  test(`Phase 2 Home and Library do not overflow at ${width}px`, async ({ authenticatedPage }) => {
    await authenticatedPage.setViewportSize({ width, height: 844 });
    await installLibraryResponse(authenticatedPage);
    await installActiveSession(authenticatedPage);

    for (const route of ['/home', '/library']) {
      await authenticatedPage.goto(route);
      const dimensions = await authenticatedPage.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect.soft(dimensions.document, `${route} document overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect.soft(dimensions.body, `${route} body overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  });
}
