import { test, expect, type Page } from '@playwright/test';
import { PUZZLES } from '../src/lab2/games/treasure/puzzles';

/**
 * 보물섬 탐험 (lab game "treasure"): on every target phone the play screen fits with no scroll,
 * the board is large, the tools and the clear card are on screen, and a stage can be cleared.
 * Set TREASURE_SHOTS=<dir> to also save screenshots of stage 1, 7 and 15 for review.
 */
const GAME = '보물섬 탐험';
const SHOTS = process.env.TREASURE_SHOTS;

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function openStage(page: Page, n: number) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['treasure'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
  await expect(page.locator('.treasure-cell')).toHaveCount(PUZZLES[n - 1].w * PUZZLES[n - 1].h);
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Digs the X, then every safe square (already-open ones are no-ops). */
async function solve(page: Page, n: number) {
  const p = PUZZLES[n - 1];
  const cells = page.locator('.treasure-cell');
  await cells.nth(p.start).click();
  for (let i = 0; i < p.w * p.h; i++) {
    if (p.crabs.includes(i)) continue;
    if (await cells.nth(i).evaluate((el) => el.classList.contains('sand'))) await cells.nth(i).click();
  }
}

async function checkFits(page: Page, width: number, height: number, n: number) {
  const o = await overflow(page);
  expect(o.y).toBeLessThanOrEqual(1);
  expect(o.x).toBeLessThanOrEqual(1);
  const p = PUZZLES[n - 1];
  const board = (await page.locator('.lab2-board-fit').boundingBox())!;
  const cell = (await page.locator('.treasure-cell').first().boundingBox())!;
  if (height > 480) {
    // The board fills most of the short side; cells stay big enough for a finger.
    const short = Math.min(width, height);
    expect(Math.max(board.width, board.height)).toBeGreaterThanOrEqual(short * 0.75);
    expect(cell.width).toBeGreaterThanOrEqual(p.w >= 8 ? 32 : 40);
  } else expect(cell.width).toBeGreaterThanOrEqual(p.w >= 7 ? 22 : 30);
  for (const label of ['깃발', '되돌리기', '처음부터', '힌트']) {
    const tool = page.getByRole('button', { name: label, exact: true });
    await expect(tool).toBeInViewport({ ratio: 1 });
    expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
}

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: stages 1, 7, 15 fit one screen; stage 1 clears with the card in view`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const tag = `${width}x${height}`;
    for (const n of [15, 7]) {
      await openStage(page, n);
      await checkFits(page, width, height, n);
      // Mid-game look: dig the X, flag one crab next to the open area via the flag tool.
      const p = PUZZLES[n - 1];
      await page.locator('.treasure-cell').nth(p.start).click();
      await page.getByRole('button', { name: '힌트', exact: true }).click();
      await checkFits(page, width, height, n);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/stage${n}-${tag}.png` });
    }
    await openStage(page, 1);
    await checkFits(page, width, height, 1);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/stage1-start-${tag}.png` });
    await solve(page, 1);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '다음 →']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await expect(page.locator('.treasure-chest')).toBeVisible();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/stage1-clear-${tag}.png` });
  });
}

test('rules: X first, a pinch costs a star, flags and undo work, hint shows a step', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 2);
  const p = PUZZLES[1];
  const cells = page.locator('.treasure-cell');
  // Before the X is dug, other squares only point at the X.
  const other = p.start === 0 ? 1 : 0;
  await cells.nth(other).click();
  await expect(page.locator('.lab2-status')).toContainText('표시부터');
  await expect(cells.nth(p.start)).toHaveClass(/glow/);
  await cells.nth(p.start).click();
  await expect(cells.nth(p.start)).toHaveClass(/dug/);
  // Flag mode: put a flag on a crab, then take it out again.
  const crab = p.crabs[0];
  await page.getByRole('button', { name: '깃발', exact: true }).click();
  await expect(page.getByRole('button', { name: '깃발', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await cells.nth(crab).click();
  await expect(cells.nth(crab).locator('.treasure-flag')).toBeVisible();
  await page.getByRole('button', { name: '되돌리기', exact: true }).click();
  await expect(cells.nth(crab).locator('.treasure-flag')).toHaveCount(0);
  // Dig a crab by mistake: it pinches and shows the crab.
  await page.getByRole('button', { name: '깃발', exact: true }).click();
  await cells.nth(crab).click();
  await expect(cells.nth(crab)).toHaveClass(/pinched/);
  await expect(page.locator('.lab2-status')).toContainText('물렸어요');
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.locator('.treasure-cell.glow')).toHaveCount(1);
  await solve(page, 2);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // One pinch + one hint: one star.
  await expect(page.locator('.lab2-status')).toContainText('보물');
  const stars = await page.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:lab2:progress:treasure') ?? '{}'));
  expect(stars.stars.t2).toBe(1);
});

test('dark mode: board and numbers stay readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  await page.locator('.treasure-cell').nth(PUZZLES[0].start).click();
  const bg = await page.locator('.treasure-grid').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(169, 131, 74)');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dark-384x832.png` });
});
