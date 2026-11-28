import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 344, height: 882 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: 'light' });

test('title loads one density for its current theme and switches to the night painting', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/art/')) requests.push(new URL(request.url()).pathname);
  });
  await page.goto('/');
  await expect(page.locator('.title-art')).toHaveAttribute('data-art', 'ready');
  expect(requests).toEqual(['/art/v1/home/title-light@2x.webp']);
  await page.getByRole('button', { name: '어두운 화면으로' }).click();
  await expect(page.locator('.title-art')).toHaveAttribute('data-art', 'ready');
  expect(requests).toEqual(['/art/v1/home/title-light@2x.webp', '/art/v1/home/title-dark@2x.webp']);
});

test('missing artwork and fonts leave title, selected station and story usable at 344px', async ({ page }) => {
  await page.route('**/art/v1/**', route => route.fulfill({ status: 404 }));
  await page.route('**/*.woff2', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.title-art')).toHaveAttribute('data-art', 'error');
  await expect(page.locator('.title-rail')).toBeVisible();
  await expect(page.locator('.title h1')).toBeVisible();
  await expect(page.getByRole('button', { name: '시작하기', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await expect(page.locator('.route-card-art')).toHaveAttribute('data-art', 'error');
  await expect(page.locator('.route-card-emblem')).toBeVisible();
  await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
  await expect(page.locator('.story-bubble.shown')).toBeVisible();
  await expect(page.getByRole('button', { name: '건너뛰기', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: '건너뛰기', exact: true }).click();
  await expect(page.getByRole('button', { name: /^다음 판 바로 하기/ })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('train story keeps its arrival cues and next actions while its images are still loading', async ({ page }) => {
  let finishImages!: () => void;
  const waitForImages = new Promise<void>(resolve => { finishImages = resolve; });
  await page.route(/\/worlds\/train\/(?:scene-|host@)/, async route => {
    await waitForImages;
    await route.continue();
  });
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
    await expect(page.locator('.story-bubble.shown')).toBeVisible();
    await expect(page.locator('.story-backdrop')).toHaveAttribute('data-art', 'pending');
    await expect(page.locator('.story-fallback-scenery')).toBeVisible();
    const next = page.getByRole('button', { name: '다음 ▶', exact: true });
    await next.click();
    await next.click();
    await page.getByRole('button', { name: '출발!', exact: true }).click();
    await expect(page.getByRole('button', { name: /^다음 판 바로 하기/ })).toBeInViewport();
  } finally {
    finishImages();
  }
});
