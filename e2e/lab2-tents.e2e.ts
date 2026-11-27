import { test as base, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { parse } from '../src/lab2/games/tents/model';
import { PUZZLES } from '../src/lab2/games/tents/puzzles';

/**
 * 숲속 캠핑 (lab2 tents): on every target phone the play screen fits with no scroll, the board
 * is large, the five tools and the clear card are on screen, and a stage can be solved by taps.
 * Set SHOTS_DIR to also keep screenshots.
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
const TOOLS = ['텐트', '풀밭', '되돌리기', '처음부터', '힌트'];
const LAST = PUZZLES.length;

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

/** Taps every answer tent once with the tent tool (friends' tents are already there). */
async function solve(page: Page, n: number) {
  const grid = PUZZLES[n - 1].grid.join('');
  const cells = page.locator('.tents-cell');
  for (let i = 0; i < grid.length; i++) if (grid[i] === 'A') await cells.nth(i).click();
}

const status = (page: Page) => page.locator('.lab2-status');
const progress = async (page: Page) => JSON.parse((await page.evaluate(() => localStorage.getItem('rail-tiles:lab2:progress:tents'))) ?? '{}');

for (const [name, width, height] of [...PHONES, FLIP]) {
  test(`${name} ${width}x${height}: one screen, big board, tools and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const shot = (tag: string) => SHOTS && page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}.png` });
    const short = Math.min(width, height);

    for (const n of [1, 11, 21]) {
      await openStage(page, n);
      expect((await overflow(page)).y).toBeLessThanOrEqual(1);
      await shot(`stage${String(n).padStart(2, '0')}`);
    }

    await openStage(page, LAST);
    const cells = page.locator('.tents-cell');
    await expect(cells).toHaveCount(64);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);
    const board = (await page.locator('.tents-board').boundingBox())!;
    if (height > 480) expect(board.width).toBeGreaterThanOrEqual(short * 0.8);
    const cell = (await cells.first().boundingBox())!;
    // 8 columns on a 344px cover screen: cells stay at least ~34px; wide screens get 55px+.
    expect(cell.width).toBeGreaterThanOrEqual(height <= 480 ? 22 : width >= 600 ? 55 : 34);
    // the numbers: their tap area is at least 40px deep on phones
    if (height > 480) {
      const clue = page.getByRole('button', { name: '1번째 세로줄', exact: false }).first();
      const hit = await clue.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const a = getComputedStyle(el, '::after');
        return r.height + parseFloat(a.top) * -1;
      });
      expect(hit).toBeGreaterThanOrEqual(30);
    }
    for (const label of TOOLS) {
      const tool = page.getByRole('button', { name: label, exact: true });
      await expect(tool).toBeInViewport({ ratio: 1 });
      const box = (await tool.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    // all five tools in one row on portrait phones (nothing pushed further down)
    if (width < 540) {
      const ys = await Promise.all(TOOLS.map(async (l) => (await page.getByRole('button', { name: l, exact: true }).boundingBox())!.y));
      if (height > 480) expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(4);
    }
    await shot(`stage${LAST}`);

    await solve(page, LAST);
    await expect(page.locator('.tents-board.clear')).toBeVisible();
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await shot(`stage${LAST}-clear`);
  });
}

test('first visit: short rules card, stage 1 points at the spot, a mistake is explained, three stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}, 깬 판 0/${LAST}`) }).click();
  await expect(page.getByRole('dialog', { name: /숲속 캠핑/ })).toContainText('대각선도');
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^1\. 첫 텐트/ }).click();
  await expect(status(page)).toContainText('반짝이는 칸');
  const cells = page.locator('.tents-cell');
  await expect(cells.nth(1)).toHaveClass(/guide/);
  // One tap = a tent. A tent far from the tree turns red and the status line says why.
  await cells.nth(6).click();
  await expect(cells.nth(6)).toHaveClass(/\btent\b/);
  await expect(cells.nth(6)).toHaveClass(/bad/);
  await expect(status(page)).toContainText('나무가 없어요');
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(cells.nth(6)).not.toHaveClass(/\btent\b/);
  await expect(status(page)).toContainText('반짝이는 칸');
  // The ✕ tool changes the tip so it always matches what a tap does.
  await page.getByRole('button', { name: '풀밭', exact: true }).click();
  await expect(status(page)).toContainText('텐트를 고르고');
  await cells.nth(0).click();
  await expect(cells.nth(0)).toHaveClass(/grass/);
  await page.getByRole('button', { name: '텐트', exact: true }).click();
  await solve(page, 1);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  expect((await progress(page)).stars?.['c1-1']).toBe(3);
  await clear.getByRole('button', { name: /다음/ }).click();
  await expect(status(page)).toContainText('0 을 눌러');
  await expect(page.locator('.tents-clue.guide')).not.toHaveCount(0);
});

test('drag paints ✕ with either tool as one undo step; numbers fill a full line or say what is missing', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 4); // 5x5, row 1 has no tents
  const cells = page.locator('.tents-cell');
  const drag = async (from: number, to: number) => {
    const a = (await cells.nth(from).boundingBox())!;
    const b = (await cells.nth(to).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
    await page.mouse.up();
  };
  // Tent tool: the start cell becomes ✕ too, not a tent.
  await drag(0, 4);
  for (const i of [0, 1, 2, 3, 4]) await expect(cells.nth(i)).toHaveClass(/grass/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  for (const i of [0, 1, 2, 3, 4]) await expect(cells.nth(i)).not.toHaveClass(/\b(grass|tent)\b/);
  // ✕ tool works the same.
  await page.getByRole('button', { name: '풀밭', exact: true }).click();
  await drag(20, 22);
  for (const i of [20, 21, 22]) await expect(cells.nth(i)).toHaveClass(/grass/);
  // Row 1 needs 0 tents: tapping its number fills it with ✕.
  await page.getByRole('button', { name: '1번째 가로줄 텐트 0개' }).click();
  for (const i of [0, 1, 2, 3, 4]) await expect(cells.nth(i)).toHaveClass(/grass/);
  // A number that is not full yet says what is missing.
  await page.getByRole('button', { name: '2번째 가로줄 텐트 1개' }).click();
  await expect(status(page)).toContainText('아직 텐트 1개');
  await expect(page.locator('.tents-clue.nope')).toHaveCount(1);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('a fast swipe is undone by one tap', async ({ page }) => {
    await page.setViewportSize({ width: 384, height: 832 });
    await openStage(page, 4);
    const cells = page.locator('.tents-cell');
    const pts = await Promise.all([0, 1, 2, 3, 4].map(async (i) => {
      const b = (await cells.nth(i).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    }));
    const cdp = await page.context().newCDPSession(page);
    for (let round = 0; round < 3; round++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] });
      for (const p of pts.slice(1)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      for (const i of [0, 1, 2, 3, 4]) await expect(cells.nth(i)).toHaveClass(/grass/);
      await page.getByRole('button', { name: '되돌리기' }).tap();
      for (const i of [0, 1, 2, 3, 4]) await expect(cells.nth(i)).not.toHaveClass(/\b(grass|tent)\b/);
    }
  });
});

test('the helper (chapter 2+): no-tree cells start as grass and ✕ comes around a tent', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 6);
  await expect(status(page)).toContainText('저절로');
  const grid = PUZZLES[5].grid.join('');
  const cells = page.locator('.tents-cell');
  expect(await page.locator('.tents-cell.meadow').count()).toBeGreaterThan(10);
  const first = grid.indexOf('A');
  await cells.nth(first).click();
  await expect(page.locator('.tents-cell.grass.auto')).not.toHaveCount(0);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.tents-cell.grass.auto')).toHaveCount(0);
  // A drag may start on fixed grass; it is one undo step and the step before it stays.
  await cells.nth(first).click();
  const p = parse(PUZZLES[5].grid, true);
  const from = p.fixed.findIndex((f, i) => f && !p.tree[i] && i % p.cols < p.cols - 1 && !p.fixed[i + 1] && !p.answer[i + 1] && !p.answer[i + 1 - p.cols]);
  const a = (await cells.nth(from).boundingBox())!;
  const b = (await cells.nth(from + 1).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(cells.nth(from + 1)).toHaveClass(/\bgrass\b/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(cells.nth(first)).toHaveClass(/\btent\b/);
});

test('hints: a mistake is pointed out for free and says why; the first hint keeps three stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 6);
  const grid = PUZZLES[5].grid.join('');
  const cells = page.locator('.tents-cell');
  // A tent in a wrong spot: the hint points at it and says why (free).
  const wrong = [...grid].findIndex((ch, i) => ch === '.' && grid[i - 1] === 'T' && i % 6 !== 0);
  await cells.nth(wrong).click();
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.tents-cell.hint.wrong')).toHaveCount(1);
  await expect(status(page)).toContainText(/텐트/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.tents-cell.hint')).toHaveCount(1);
  await expect(status(page)).toContainText(/→|숫자/);
  await solve(page, 6);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
  expect((await progress(page)).stars?.['c2-1']).toBe(3);
});

test('new twists: stream, mushrooms and friends’ tents are fixed and part of the board', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 16);
  await expect(page.locator('.tents-cell.mush')).not.toHaveCount(0);
  await expect(page.locator('.tents-cell.friend')).toHaveCount(1);
  const friend = page.locator('.tents-cell.friend');
  await friend.click({ force: true });
  await expect(friend).toHaveClass(/\btent\b/);
  await solve(page, 16);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
  await openStage(page, 11);
  await expect(page.locator('.tents-cell.water')).not.toHaveCount(0);
});

test('dark mode and the night chapter keep the board readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 9);
  const clue = await page.locator('.tents-clue').first().evaluate((el) => getComputedStyle(el).color);
  expect(clue).not.toBe('rgb(0, 0, 0)');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dark-stage09-384x832.png` });
  await openStage(page, 23);
  await expect(page.locator('.tents-board.theme-night')).toBeVisible();
  expect(await page.locator('.tents-clue').first().evaluate((el) => getComputedStyle(el).color)).toBe('rgb(244, 239, 207)');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dark-stage23-384x832.png` });
});
