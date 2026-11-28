import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block', viewport: { width: 344, height: 882 } });

for (const asset of ['Garage-*.js', 'WorldStory-*.css']) {
  test(`failed ${asset} download leaves a usable recovery screen and keeps progress`, async ({ page }) => {
    const pattern = `**/assets/${asset}`;
    const progress = { schemaVersion: 2, stars: { 'last-run': 3 }, stories: ['train'], look: { body: 'body-red' } };
    await page.goto('/');
    await page.evaluate(saved => localStorage.setItem('rail-tiles:progress', JSON.stringify(saved)), progress);
    await page.reload();
    await page.route(pattern, route => route.abort());

    const enter = async () => {
      if (asset.startsWith('Garage')) {
        await page.getByRole('button', { name: /기차 꾸미기/ }).click();
      } else {
        await page.getByRole('button', { name: /시작하기|노선도 보기/ }).click();
        await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
        await page.getByRole('button', { name: '이야기 다시 보기', exact: true }).click();
      }
    };
    await enter();
    const error = page.getByRole('alert');
    await expect(error).toBeVisible();
    await expect(error.getByRole('heading')).toBeFocused();
    await expect(error.getByRole('button', { name: '다시 불러오기', exact: true })).toBeInViewport();
    await error.getByRole('button', { name: '처음 화면으로', exact: true }).click();
    await expect(page.locator('.title')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:progress')!))).toEqual(progress);

    // React.lazy remembers a rejected import. A deliberate reload can retry after connectivity returns.
    await page.unroute(pattern);
    await enter();
    await expect(error).toBeVisible();
    await Promise.all([
      page.waitForEvent('load'),
      error.getByRole('button', { name: '다시 불러오기', exact: true }).click(),
    ]);
    await enter();
    await expect(page.locator(asset.startsWith('Garage') ? '.garage-showcase' : '.story-bubble.shown')).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:progress')!))).toEqual(progress);
  });
}

test('a pending screen download announces loading instead of showing an empty page', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/assets/SaveScreen-*.js', async route => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: /기록 지키기/ }).click();
    await expect(page.getByRole('status')).toHaveText('화면을 여는 중…');
    await expect(page.getByRole('status')).toBeInViewport();
    release();
    await expect(page.locator('.save-screen')).toBeVisible();
  } finally {
    release();
  }
});
