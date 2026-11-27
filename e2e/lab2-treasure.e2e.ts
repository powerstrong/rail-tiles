import { test, expect, type Page } from '@playwright/test';
import { PUZZLES } from '../src/lab2/games/treasure/puzzles';
import { dig, fresh, hint, needsPair, neighbours, numbers, type PlayState, toggleFlag, won } from '../src/lab2/games/treasure/model';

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
    expect(cell.width).toBeGreaterThanOrEqual(p.w >= 8 ? 38 : 44);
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

async function setMode(page: Page, flag: boolean) {
  const tool = page.getByRole('button', { name: '깃발', exact: true });
  if ((await tool.getAttribute('aria-pressed')) !== String(flag)) await tool.click();
}

async function longPress(page: Page, n: number) {
  const box = (await page.locator('.treasure-cell').nth(n).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
}

test('rules: X first (even in flag mode), pinch shows the warning number, repeat hint is free', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 6);
  const p = PUZZLES[5];
  const cells = page.locator('.treasure-cell');
  // Before the X is dug, other squares only point at the X.
  const other = p.start === 0 ? 1 : 0;
  await cells.nth(other).click();
  await expect(page.locator('.lab2-status')).toContainText('표시부터');
  await expect(cells.nth(p.start)).toHaveClass(/glow/);
  // Flag tool switched on first: the X still digs (and the tool goes back to digging).
  await setMode(page, true);
  await cells.nth(p.start).click();
  await expect(cells.nth(p.start)).toHaveClass(/dug/);
  await expect(page.getByRole('button', { name: '깃발', exact: true })).toHaveAttribute('aria-pressed', 'false');
  // Flag mode: put a flag on a crab, then undo it.
  const crab = p.crabs[0];
  await setMode(page, true);
  await cells.nth(crab).click();
  await expect(cells.nth(crab).locator('.treasure-flag')).toBeVisible();
  await page.getByRole('button', { name: '되돌리기', exact: true }).click();
  await expect(cells.nth(crab).locator('.treasure-flag')).toHaveCount(0);
  // Long press plants a flag in dig mode, and a second long press lifts it.
  await setMode(page, false);
  await longPress(page, crab);
  await expect(cells.nth(crab).locator('.treasure-flag')).toBeVisible();
  await expect(cells.nth(crab)).toHaveClass(/sand/);
  await longPress(page, crab);
  await expect(cells.nth(crab).locator('.treasure-flag')).toHaveCount(0);
  // Dig a crab by mistake: it pinches and shows the crab.
  await cells.nth(crab).click();
  await expect(cells.nth(crab)).toHaveClass(/pinched/);
  await expect(page.locator('.lab2-status')).toContainText('물렸어요');
  // Hint twice without moving costs one slip: 💦 2 (pinch + hint).
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.locator('.treasure-cell.glow')).toHaveCount(1);
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.locator('.treasure-chip.soft')).toHaveText('💦 2');
  await setMode(page, false);
  await solve(page, 6);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  await expect(page.locator('.lab2-status')).toContainText('보물');
  // Counter shows 0 on the clear screen; 2 slips on a 6x6 still give 3 stars.
  await expect(page.locator('.treasure-chip').first()).toHaveText('🦀 0');
  const stars = await page.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:lab2:progress:treasure') ?? '{}'));
  expect(stars.stars.t6).toBe(3);
});

test('a pinch next to a number that warned outlines that number', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  const p = PUZZLES[0];
  // Play hints in the model until a crab is proven, then step on it in the page.
  let st: PlayState = dig(p, fresh(p), p.start).state;
  const moves: number[] = [];
  let target = -1;
  for (let g = 0; g < 50 && target < 0; g++) {
    const h = hint(p, st)!;
    if (h.kind === 'crab') target = h.cell;
    else {
      moves.push(h.cell);
      st = dig(p, st, h.cell).state;
    }
  }
  const cells = page.locator('.treasure-cell');
  await cells.nth(p.start).click();
  for (const m of moves) if (await cells.nth(m).evaluate((el) => el.classList.contains('sand'))) await cells.nth(m).click();
  await cells.nth(target).click();
  await expect(page.locator('.lab2-status')).toContainText('점선 숫자');
  await expect(page.locator('.treasure-cell.because')).not.toHaveCount(0);
});

test('stage 2 needs a flag on every crab; a flagged-out number digs around it at once', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  await openStage(page, 2);
  const p = PUZZLES[1];
  const nums = numbers(p);
  const cells = page.locator('.treasure-cell');
  await cells.nth(p.start).click();
  // Find a dug number next to exactly its crabs: flag them, then tap the number.
  const opened = dig(p, fresh(p), p.start).state;
  const num = opened.dug.findIndex((d, i) => d && nums[i] > 0 && neighbours(p.w, p.h, i).some((n) => !opened.dug[n] && nums[n] >= 0));
  expect(num).toBeGreaterThanOrEqual(0);
  for (const n of neighbours(p.w, p.h, num)) if (nums[n] < 0) await longPress(page, n);
  await cells.nth(num).click();
  const safe = neighbours(p.w, p.h, num).filter((n) => nums[n] >= 0);
  for (const n of safe) await expect(cells.nth(n)).toHaveClass(/dug/);
  // Dig the rest: not cleared until every crab has a flag.
  await solve(page, 2);
  await expect(page.locator('.lab2-status')).toContainText('🚩를 다 꽂아요');
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '깃발', exact: true })).toHaveAttribute('aria-pressed', 'true');
  for (const c of p.crabs) if ((await cells.nth(c).locator('.treasure-flag').count()) === 0) await cells.nth(c).click();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('stage 9 shows the two-number rule by itself: circled squares, then the answer', async ({ page }) => {
  await page.setViewportSize({ width: 369, height: 905 });
  await openStage(page, 9);
  const p = PUZZLES[8];
  const cells = page.locator('.treasure-cell');
  await cells.nth(p.start).click();
  let st: PlayState = dig(p, fresh(p), p.start).state;
  for (let g = 0; g < 80 && !won(p, st); g++) {
    // Stop where one number is not enough any more and let the game show the way.
    if (needsPair(p, st)) break;
    const h = hint(p, st)!;
    if (h.kind === 'crab') {
      await setMode(page, true);
      st = toggleFlag(st, h.cell);
    } else {
      await setMode(page, false);
      st = dig(p, st, h.cell).state;
    }
    await cells.nth(h.cell).click();
    await page.waitForTimeout(80);
  }
  await expect(page.locator('.treasure-cell.zone')).not.toHaveCount(0, { timeout: 3000 });
  await expect(page.locator('.lab2-status')).toContainText('새 방법');
  await expect(page.locator('.treasure-cell.because')).toHaveCount(2);
  // Second beat: the answer square glows. Guided help is free.
  await expect(page.locator('.treasure-cell.glow')).toHaveCount(1, { timeout: 4000 });
  await expect(page.locator('.lab2-status')).toContainText('주황');
  await expect(page.locator('.treasure-cell.because.pa')).toHaveCount(1);
  await expect(page.locator('.treasure-chip.soft')).toHaveCount(0);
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
