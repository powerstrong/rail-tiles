import { test as base, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { PUZZLES } from '../src/lab2/games/tents/puzzles';

/**
 * 숲속 캠핑 (lab2 tents): on every target phone the play screen fits with no scroll, the board
 * is large, the four tools and the clear card are on screen, and a stage can be solved by taps.
 * Set SHOTS_DIR to also keep screenshots of stage 1, a chapter-2 stage and the last stage.
 */
const test = base.extend<{ runtimeErrors: void }>({
  runtimeErrors: [async ({ context }, use) => {
    const errors: string[] = [];
    context.on('page', (page) => {
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    });
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});

const GAME = '숲속 캠핑';
const SHOTS = process.env.SHOTS_DIR;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);
const FLIP: [string, number, number] = ['Flip cover', 360, 300];

async function openStage(page: Page, n: number, seen = true) {
  await page.goto('/');
  if (seen) await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['tents'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  if (!seen) await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
  await expect(page.locator('.tents-cell').first()).toBeVisible();
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Taps every answer tent (twice: empty → ✕ → tent). */
async function solve(page: Page, n: number) {
  const grid = PUZZLES[n - 1].grid.join('');
  const cells = page.locator('.tents-cell');
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== 'A') continue;
    await cells.nth(i).click();
    await cells.nth(i).click();
  }
}

for (const [name, width, height] of [...PHONES, FLIP]) {
  test(`${name} ${width}x${height}: one screen, big board, tools and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const shot = (tag: string) => SHOTS && page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}.png` });

    for (const n of [1, 7]) {
      await openStage(page, n);
      expect((await overflow(page)).y).toBeLessThanOrEqual(1);
      await shot(`stage${String(n).padStart(2, '0')}`);
    }

    await openStage(page, 15);
    const cells = page.locator('.tents-cell');
    await expect(cells).toHaveCount(64);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);
    const board = (await page.locator('.tents-board').boundingBox())!;
    const short = Math.min(width, height);
    if (height > 480) expect(board.width).toBeGreaterThanOrEqual(short * 0.75);
    const cell = (await cells.first().boundingBox())!;
    // 8 columns on a 344px cover screen: cells stay at least ~34px; wide screens get 44px+.
    expect(cell.width).toBeGreaterThanOrEqual(height <= 480 ? 22 : width >= 600 ? 44 : 33);
    for (const label of ['되돌리기', '처음부터', '힌트', '✕ 먼저']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await shot('stage15');

    await solve(page, 15);
    await expect(page.locator('.tents-board.clear')).toBeVisible();
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await shot('stage15-clear');
  });
}

test('first visit: rules card, then stage 1 with its tip; three stars with no hint', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}, 깬 판 0/15`) }).click();
  await expect(page.getByRole('dialog', { name: /숲속 캠핑/ })).toContainText('대각선도 안 돼요');
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^1\. 첫 텐트/ }).click();
  await expect(page.locator('.lab2-status')).toContainText('두 번 눌러 텐트');
  // A tent in the wrong place turns red and the line number warns.
  const cells = page.locator('.tents-cell');
  await cells.nth(0).click();
  await cells.nth(0).click();
  await expect(cells.nth(0)).toHaveClass(/bad/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await page.getByRole('button', { name: '처음부터' }).click();
  await solve(page, 1);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('rail-tiles:lab2:progress:tents'))) ?? '{}').stars?.['c1-1']).toBe(3);
  await clear.getByRole('button', { name: /다음/ }).click();
  await expect(page.locator('.lab2-status')).toContainText('숫자');
});

test('drag paints ✕ over many cells as one undo step; a full number fills its line', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 2); // 4x4: rows 3 and 4 have no tents
  const cells = page.locator('.tents-cell');
  const a = (await cells.nth(8).boundingBox())!;
  const b = (await cells.nth(11).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  for (const i of [8, 9, 11]) await expect(cells.nth(i)).toHaveClass(/grass/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  for (const i of [8, 9, 11]) await expect(cells.nth(i)).not.toHaveClass(/grass/);
  // Row 4 needs 0 tents: tapping its number fills it with ✕.
  await page.getByRole('button', { name: '4번째 가로줄 텐트 0개' }).click();
  for (const i of [12, 13, 14, 15]) await expect(cells.nth(i)).toHaveClass(/grass/);
});

test('hint marks one cell and says why; using it gives two stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 6);
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.tents-cell.hint')).toHaveCount(1);
  await expect(page.locator('.lab2-status')).toContainText(/→/);
  await solve(page, 6);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  const stars = JSON.parse((await page.evaluate(() => localStorage.getItem('rail-tiles:lab2:progress:tents'))) ?? '{}');
  expect(stars.stars?.['c2-1']).toBe(2);
});

test('tap order toggle: tent first', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  await page.getByRole('button', { name: '✕ 먼저' }).click();
  await expect(page.getByRole('button', { name: '⛺ 먼저' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.tents-cell').nth(1).click();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('dark mode keeps the board readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 9);
  const clue = await page.locator('.tents-clue').first().evaluate((el) => getComputedStyle(el).color);
  expect(clue).not.toBe('rgb(0, 0, 0)');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dark-stage09-384x832.png` });
});
