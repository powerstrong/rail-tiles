import { test, expect, type Page } from '@playwright/test';

/**
 * The per-game e2e every lab game needs (copy as e2e/lab2-<id>.e2e.ts): open the game on
 * every target phone, check the play screen fits with no scroll, the board is large, the
 * controls and the clear card's buttons are on screen, and solve a stage.
 */
const GAME = '예시: 불 켜기';

// Portrait CSS viewports: installed-PWA height, and a browser height ~90px shorter.
const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function playStage(page: Page, n: number) {
  await page.goto('/?labdev=1');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['_example'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: one screen, big board, controls and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playStage(page, 3);
    const tiles = page.locator('.lab2x-tile');
    await expect(tiles).toHaveCount(25);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);

    const board = (await page.locator('.lab2-board-fit').boundingBox())!;
    const short = Math.min(width, height);
    // Phones: the board takes most of the short side; the Flip cover still keeps tiles tappable.
    if (height > 480) expect(board.width).toBeGreaterThanOrEqual(short * 0.75);
    const tile = (await tiles.first().boundingBox())!;
    expect(tile.width).toBeGreaterThanOrEqual(height > 480 ? 44 : 30);
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    for (let i = 0; i < 25; i++) await tiles.nth(i).click();
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/lab2-example-${width}x${height}.png` });
  });
}

test('dark mode keeps the lab readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 1);
  const bg = await page.locator('.lab2-tool').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
});
