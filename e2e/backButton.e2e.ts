import { test, expect, type Page } from '@playwright/test';

/** What the phone's back button does to the page: one step back in history. */
const back = (page: Page) => page.evaluate(() => history.back());

/** The phone's back button steps back one screen instead of closing the app. */
test('back button walks back through the screens and leaves only from the title', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 384, height: 832 });
  await page.goto('/');
  const start = page.getByRole('button', { name: '시작하기', exact: true });
  await start.click();
  await expect(page.locator('.route-station').first()).toBeVisible();

  // Route map → title.
  await back(page);
  await expect(start).toBeVisible();

  // Route map → lab → a game's stage list → a stage; then back, back, back, back.
  await start.click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  const labHead = page.getByRole('heading', { name: '🧪 실험실' });
  await expect(labHead).toBeVisible();
  await page.locator('.lab2-card-open').first().click();
  await expect(labHead).toBeHidden();
  const stageList = page.url();
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.locator('[data-stage-index="0"]').first().click();
  await expect(page.locator('[data-stage-index="0"]')).toHaveCount(0);
  expect(page.url()).toBe(stageList);
  await back(page); // stage → stage list
  await expect(page.locator('[data-stage-index="0"]').first()).toBeVisible();
  await back(page); // stage list → lab front page
  await expect(labHead).toBeVisible();
  await back(page); // lab → route map
  await expect(page.locator('.route-station').first()).toBeVisible();

  // Route map → a world (its arrival story) → back to the map.
  await page.locator('.route-card .primary').click();
  await expect(page.locator('.route-station')).toHaveCount(0);
  await back(page);
  await expect(page.locator('.route-station').first()).toBeVisible();

  // The on-screen back buttons and the phone's back button agree: map → title on screen,
  // and then the extra history entry is gone, so back leaves the app.
  await back(page);
  await expect(start).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state?.railTilesBack ?? false)).toBe(false);
  await start.click();
  await page.locator('.route-station').first().waitFor();
  await page.getByRole('button', { name: '타이틀로' }).click();
  await expect(start).toBeVisible();
  await expect.poll(() => page.evaluate(() => history.state?.railTilesBack ?? false)).toBe(false);
  expect(errors).toEqual([]);
});
