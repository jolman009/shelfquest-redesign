import { expect, test } from '@playwright/test';

const publicRoutes = ['/', '/login', '/signup'];
const mobileWidths = [320, 360, 390];

for (const width of mobileWidths) {
  test(`public surfaces do not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });

    for (const route of publicRoutes) {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect.soft(dimensions.document, `${route} document overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect.soft(dimensions.body, `${route} body overflow`).toBeLessThanOrEqual(dimensions.viewport + 1);
    }
  });
}

test('landing header controls remain within 390px and meet the preferred target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const header = page.locator('.mk-nav').first();
  await expect(header).toBeVisible();
  const controls = header.locator('a, button');
  const count = await controls.count();

  for (let index = 0; index < count; index += 1) {
    const control = controls.nth(index);
    if (!(await control.isVisible())) continue;
    const box = await control.boundingBox();
    expect.soft(box?.height, `header control ${index} height`).toBeGreaterThanOrEqual(43.5);
    expect.soft(box?.x, `header control ${index} left edge`).toBeGreaterThanOrEqual(-0.5);
    expect.soft((box?.x || 0) + (box?.width || 0), `header control ${index} right edge`).toBeLessThanOrEqual(390.5);
  }
});

for (const route of ['/login', '/signup']) {
  test(`${route} primary and icon buttons meet the preferred target`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route);

    const controls = page.locator('.auth-form-pane button');
    const count = await controls.count();
    for (let index = 0; index < count; index += 1) {
      const control = controls.nth(index);
      if (!(await control.isVisible())) continue;
      const box = await control.boundingBox();
      expect.soft(box?.height, `${route} button ${index} height`).toBeGreaterThanOrEqual(43.5);
    }
  });
}
