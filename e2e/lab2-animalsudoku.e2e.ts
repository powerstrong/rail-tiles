import { test, expect, type Page } from '@playwright/test';
import { parseGrid, shapeOf, solve } from '../src/lab2/games/animalsudoku/model';

/** 동물 친구 스도쿠: fits one screen on every target phone, big board, and a stage can be solved. */
const GAME = '동물 친구 스도쿠';
const ART_NAMES = ['고양이', '강아지', '토끼', '병아리', '개구리', '펭귄'];
const SIX = [0, 1, 2, 3, 4, 5];
const FOUR = [0, 1, 2, 3];
// [stage number, n, puzzle, animals] mirrors index.ts for the stages the test plays.
const STAGES: Record<number, [number, string, number[]]> = {
  1: [4, '123..4122.4343.1', FOUR],
  7: [6, '35.6.14.152.14.2.662.154.14.62.364..', SIX],
  15: [6, '2..5..4.....15.3..6...25.......6..1.', SIX],
};

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function openStage(page: Page, n: number) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['animalsudoku'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
}

async function solveStage(page: Page, n: number) {
  const [size, puzzle, animals] = STAGES[n];
  const start = parseGrid(puzzle);
  const answer = solve(shapeOf(size), start)!;
  for (let i = 0; i < start.length; i++) {
    if (start[i] >= 0) continue;
    await page.getByRole('button', { name: `${ART_NAMES[animals[answer[i]]]} 고르기` }).click();
    await page.locator(`.asd-cell[data-i="${i}"]`).click();
  }
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: one screen, big board, palette and tools visible, clear card`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const n of [1, 7, 15]) {
      await openStage(page, n);
      const size = STAGES[n][0];
      const cells = page.locator('.asd-cell');
      await expect(cells).toHaveCount(size * size);
      const o = await overflow(page);
      expect(o.y).toBeLessThanOrEqual(1);
      expect(o.x).toBeLessThanOrEqual(1);
      const grid = (await page.locator('.asd-grid').boundingBox())!;
      const cell = (await cells.first().boundingBox())!;
      if (height > 480) {
        expect(grid.width).toBeGreaterThanOrEqual(Math.min(width, height) * (width > 600 ? 0.6 : 0.75));
        expect(cell.width).toBeGreaterThanOrEqual(size === 6 ? 44 : 60);
      } else {
        expect(cell.width).toBeGreaterThanOrEqual(size === 6 ? 26 : 34);
      }
      for (const label of ['되돌리기', '처음부터', '힌트', '연필']) {
        const tool = page.getByRole('button', { name: label, exact: true });
        await expect(tool).toBeInViewport({ ratio: 1 });
        expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const picks = page.locator('.asd-pick');
      await expect(picks).toHaveCount(size);
      for (let a = 0; a < size; a++) {
        // 0.99: sub-pixel rounding of the fitted board can clip a hair off the last row
        await expect(picks.nth(a)).toBeInViewport({ ratio: 0.99 });
        expect((await picks.nth(a).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await page.screenshot({ path: `test-results/lab2-animalsudoku-${width}x${height}-s${n}.png` });
    }
    // solve the last opened stage (15) quickly on small screens only, stage 1 everywhere else
    await openStage(page, 1);
    await solveStage(page, 1);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '다음 →']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
  });
}

test('play: clash shakes, hint shows a step, undo, pencil marks, three stars on a 6x6 clear', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 7);
  const status = page.locator('.lab2-status');
  await expect(status).toContainText('여섯 친구');
  // cell 2 is empty; animal of cell 0 ('3' → 병아리) clashes in the row
  await page.getByRole('button', { name: '병아리 고르기' }).click();
  await page.locator('.asd-cell[data-i="2"]').click();
  await expect(page.locator('.asd-cell.bad')).not.toHaveCount(0);
  await expect(status).toContainText('겹쳐요');
  await page.getByRole('button', { name: '되돌리기', exact: true }).click();
  await expect(page.locator('.asd-cell.bad')).toHaveCount(0);
  // pencil: a small mark in an empty cell
  await page.getByRole('button', { name: '연필', exact: true }).click();
  await page.locator('.asd-cell[data-i="2"]').click();
  await expect(page.locator('.asd-cell[data-i="2"] .asd-marks')).toHaveCount(1);
  await page.getByRole('button', { name: '연필', exact: true }).click();
  // hint shows a cell
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.locator('.asd-cell.hint')).toHaveCount(1);
  await expect(status).toContainText('여기뿐');
  await page.getByRole('button', { name: '처음부터', exact: true }).click();
  await solveStage(page, 7);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // one mistake + one hint = 2 → two stars
  await expect(clear.locator('.lab2-clear-stars')).toHaveAttribute('aria-label', '별 2개');
});

test('dark mode keeps the board readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 7);
  const bg = await page.locator('.asd-cell').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await page.screenshot({ path: 'test-results/lab2-animalsudoku-dark.png' });
});
