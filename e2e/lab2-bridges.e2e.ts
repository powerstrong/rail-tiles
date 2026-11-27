import { test, expect, type Page } from '@playwright/test';
import { STAGES } from '../src/lab2/games/bridges/stages';
import { logicSolve, parse } from '../src/lab2/games/bridges/model';

/**
 * 섬 다리 놓기 on every target phone: the play screen fits with no scroll, the board is large,
 * islands stay tappable, the tools and the clear card's buttons are on screen, and a stage is
 * solved by tapping islands (and by dragging).
 * BRIDGES_SHOTS=<dir> also saves stage 1, 2-3 and 3-5 screenshots there.
 */
const GAME = '섬 다리 놓기';

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);
const FLIP: [string, number, number] = ['Flip cover', 360, 300];

async function open(page: Page, n: number) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['bridges'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
  await expect(page.locator('.bridges-svg')).toBeVisible();
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Solves a stage by tapping one island and then the other, once per bridge. */
async function solveByTaps(page: Page, index: number) {
  const p = parse(STAGES[index].rows);
  const answer = logicSolve(p)!;
  for (const e of p.edges) {
    for (let k = 0; k < answer[e.id]; k++) {
      await page.locator(`[data-island="${e.a}"]`).click();
      await page.locator(`[data-island="${e.b}"]`).click();
    }
  }
}

for (const [name, width, height] of [...PHONES, FLIP]) {
  test(`${name} ${width}x${height}: one screen, big board, tools and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const last = STAGES.length - 1;
    await open(page, last + 1);
    const p = parse(STAGES[last].rows);
    await expect(page.locator('.bridges-island')).toHaveCount(p.islands.length);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);

    const board = (await page.locator('.lab2-board-fit').boundingBox())!;
    const short = Math.min(width, height);
    // the board's long side spans most of the screen's short side (the puzzle is not square)
    if (height > 480) expect(Math.max(board.width, board.height)).toBeGreaterThanOrEqual(short * 0.75);
    // one cell = one island's tap area (tall boards turn sideways on wide screens)
    const [, , cols, rows] = (await page.locator('.bridges-svg').getAttribute('viewBox'))!.split(' ').map(Number);
    expect([cols, rows].sort()).toEqual([p.w, p.h].sort());
    const cell = Math.min(board.width / cols, board.height / rows);
    expect(cell).toBeGreaterThanOrEqual(height > 480 ? 44 : 26);
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await solveByTaps(page, last);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    await expect(clear.locator('.star-row svg')).toHaveCount(3);
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
  });
}

test('drag from island to island builds a bridge; tapping the bridge makes it double', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await open(page, 1);
  await expect(page.locator('.lab2-status')).toContainText('끌어');
  const a = (await page.locator('[data-island="0"]').boundingBox())!;
  const b = (await page.locator('[data-island="1"]').boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2 + a.width / 2, a.y + a.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' }).locator('.star-row svg')).toHaveCount(3);

  // stage 2: tap the bridge again to make it double
  await page.getByRole('button', { name: '다음 →' }).click();
  await page.locator('[data-island="0"]').click();
  await page.locator('[data-island="1"]').click();
  await expect(page.locator('.bridges-bridge .bridges-rail')).toHaveCount(1);
  const svg = (await page.locator('.bridges-svg').boundingBox())!;
  await page.mouse.click(svg.x + svg.width / 2, svg.y + svg.height / 2);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('undo, reset and hint', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  await open(page, 6);
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.bridges-ghost.hint')).toHaveCount(1);
  await expect(page.locator('.lab2-status')).toContainText('다리');
  // follow the hint: the two glowing islands
  const ids = await page.locator('.bridges-island.glow').evaluateAll((els) => els.map((e) => e.getAttribute('data-island')));
  expect(ids).toHaveLength(2);
  await page.locator(`[data-island="${ids[0]}"]`).click();
  await page.locator(`[data-island="${ids[1]}"]`).click();
  await expect(page.locator('.bridges-bridge')).toHaveCount(1);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
  await page.locator(`[data-island="${ids[0]}"]`).click();
  await page.locator(`[data-island="${ids[1]}"]`).click();
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
});

test('dark mode keeps the sea and numbers readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await open(page, 3);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.locator('.bridges-sea').evaluate((el) => getComputedStyle(el).fill)).toBe('rgb(31, 75, 98)');
  expect(await page.locator('.bridges-num').first().evaluate((el) => getComputedStyle(el).fill)).toBe('rgb(59, 42, 26)');
});

const SHOTS = process.env.BRIDGES_SHOTS;
if (SHOTS) {
  for (const [name, width, height] of [...PHONES, FLIP]) {
    test(`shots ${name} ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      for (const n of [1, 8, 15]) {
        await open(page, n);
        if (n === 8) {
          await page.locator('[data-island="0"]').click();
          await page.locator('[data-island="1"]').click();
          await page.getByRole('button', { name: '힌트' }).click();
        }
        await page.screenshot({ path: `${SHOTS}/${width}x${height}-stage${n}.png` });
        if (n === 15) {
          await solveByTaps(page, 14);
          await page.waitForTimeout(1600);
          await page.screenshot({ path: `${SHOTS}/${width}x${height}-stage15-clear.png` });
        }
      }
    });
  }
}
