import { test, expect, type Page } from '@playwright/test';
import { stages } from '../src/lab2/games/animalsudoku/index';
import { makeShape, parseGrid, solve } from '../src/lab2/games/animalsudoku/model';

/** 동물 친구 스도쿠: fits one screen on every target phone, big board, and stages can be solved. */
const GAME = '동물 친구 스도쿠';
const ART_NAMES = ['고양이', '강아지', '토끼', '병아리', '개구리', '펭귄', '돼지', '판다', '코알라', '사자'];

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
  await expect(page.locator('.asd-cell')).toHaveCount(stages[n - 1].n ** 2);
}

function answerOf(n: number) {
  const st = stages[n - 1];
  const start = parseGrid(st.puzzle);
  return { st, start, answer: solve(makeShape({ n: st.n, tall: st.tall, rooms: st.rooms, diag: st.diag }), start)! };
}

const pickBtn = (page: Page, n: number, a: number) => page.getByRole('button', { name: `${ART_NAMES[stages[n - 1].animals[a]]} 고르기` });

async function solveStage(page: Page, n: number) {
  const { start, answer } = answerOf(n);
  for (let i = 0; i < start.length; i++) {
    if (start[i] >= 0) continue;
    await pickBtn(page, n, answer[i]).click();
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
    const cover = height <= 480;
    // 4×4, 6×6, 5×5 free rooms, 6×6 diagonals
    for (const n of [1, 7, 16, 30]) {
      await openStage(page, n);
      const size = stages[n - 1].n;
      const o = await overflow(page);
      expect(o.y).toBeLessThanOrEqual(1);
      expect(o.x).toBeLessThanOrEqual(1);
      const grid = (await page.locator('.asd-grid').boundingBox())!;
      const cell = (await page.locator('.asd-cell').first().boundingBox())!;
      expect(Math.abs(grid.width - grid.height)).toBeLessThanOrEqual(1);
      if (!cover) {
        expect(grid.width).toBeGreaterThanOrEqual(Math.min(width, height) * (width > 600 ? 0.7 : 0.8));
        expect(cell.width).toBeGreaterThanOrEqual(size === 4 ? 70 : 50);
      } else {
        expect(cell.width).toBeGreaterThanOrEqual(size === 4 ? 50 : 34);
      }
      const tools = cover && size === 6 ? ['되돌리기', '처음부터', '힌트'] : ['되돌리기', '처음부터', '힌트', '연필'];
      for (const label of tools) {
        const tool = page.getByRole('button', { name: label, exact: true });
        await expect(tool).toBeInViewport({ ratio: 1 });
        expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      const picks = page.locator('.asd-pick');
      await expect(picks).toHaveCount(size);
      for (let a = 0; a < size; a++) {
        await expect(picks.nth(a)).toBeInViewport({ ratio: 0.99 });
        const box = (await picks.nth(a).boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(cover ? 32 : 44);
      }
      // tall phones: the board block uses the height (no big empty band)
      if (!cover && width < 600) {
        const area = (await page.locator('.lab2-board').boundingBox())!;
        const block = (await page.locator('.asd-root').boundingBox())!;
        expect(block.height).toBeGreaterThanOrEqual(area.height * 0.8);
      }
      await page.screenshot({ path: `test-results/lab2-animalsudoku-${width}x${height}-s${n}.png` });
    }
    await openStage(page, 1);
    await solveStage(page, 1);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '다음 →']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
  });
}

test('play: clash counts, quiet wrong is free, repeated hint counts once, hint turns pencil off, two-tap reset', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 7);
  const status = page.locator('.lab2-status');
  await expect(status).toContainText('여섯 친구');
  const { start, answer } = answerOf(7);
  // cell 2 is empty; the animal of cell 0 clashes in the row
  await pickBtn(page, 7, start[0]).click();
  await page.locator('.asd-cell[data-i="2"]').click();
  await expect(page.locator('.asd-cell.bad')).not.toHaveCount(0);
  await expect(status).toContainText('겹쳐요');
  await page.getByRole('button', { name: '되돌리기', exact: true }).click();
  await expect(page.locator('.asd-cell.bad')).toHaveCount(0);
  // pencil: a small mark in an empty cell, then the hint switches the pencil off
  await page.getByRole('button', { name: '연필', exact: true }).click();
  await page.locator('.asd-cell[data-i="2"]').click();
  await expect(page.locator('.asd-cell[data-i="2"] .asd-marks')).toHaveCount(1);
  for (let k = 0; k < 3; k++) await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.getByRole('button', { name: '연필', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.asd-cell.hint')).toHaveCount(1);
  await expect(status).toContainText('빈칸');
  // following the hint places the friend (not a pencil mark)
  const hinted = Number(await page.locator('.asd-cell.hint').getAttribute('data-i'));
  await page.locator('.asd-cell.hint').click();
  await expect(page.locator(`.asd-cell[data-i="${hinted}"]`)).toHaveClass(/mine/);
  // tapping your own friend with another one picked only picks it; a second tap takes it out
  const other = (answer[hinted] + 1) % 6;
  await pickBtn(page, 7, other).click();
  await page.locator(`.asd-cell[data-i="${hinted}"]`).click();
  await expect(pickBtn(page, 7, answer[hinted])).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(`.asd-cell[data-i="${hinted}"]`)).toHaveClass(/mine/);
  await page.locator(`.asd-cell[data-i="${hinted}"]`).click();
  await expect(page.locator(`.asd-cell[data-i="${hinted}"]`)).not.toHaveClass(/mine/);
  await solveStage(page, 7);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // one clash + one hint (shown three times) = 2 → two stars
  await expect(clear.locator('.lab2-clear-stars')).toHaveAttribute('aria-label', '별 2개');

  // two-tap reset starts a fresh try with fresh stars
  await clear.getByRole('button', { name: '다시', exact: true }).click();
  await pickBtn(page, 7, start[0]).click();
  await page.locator('.asd-cell[data-i="2"]').click();
  await page.locator('.asd-cell[data-i="2"]').click(); // same friend again: out
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await page.getByRole('button', { name: '힌트', exact: true }).click(); // same hint: no extra cost
  const reset = page.getByRole('button', { name: '처음부터', exact: true });
  await reset.click();
  await expect(status).toContainText('한 번 더');
  await expect(page.locator('.asd-cell.mine')).toHaveCount(0);
  await reset.click();
  await expect(status).toContainText('처음부터 새로');
  // a quiet wrong friend (no clash) costs nothing
  let quiet = -1;
  let quietA = -1;
  for (let i = 0; i < 36 && quiet < 0; i++) {
    if (start[i] >= 0) continue;
    for (let a = 0; a < 6; a++) {
      if (a === answer[i]) continue;
      const g = start.slice();
      const peers = [...Array(36).keys()].filter((j) => j !== i && (Math.floor(j / 6) === Math.floor(i / 6) || j % 6 === i % 6 || (Math.floor(j / 12) === Math.floor(i / 12) && Math.floor((j % 6) / 3) === Math.floor((i % 6) / 3))));
      if (peers.every((j) => g[j] !== a)) {
        quiet = i;
        quietA = a;
        break;
      }
    }
  }
  expect(quiet).toBeGreaterThanOrEqual(0);
  await pickBtn(page, 7, quietA).click();
  await page.locator(`.asd-cell[data-i="${quiet}"]`).click();
  await expect(page.locator('.asd-cell.bad')).toHaveCount(0);
  await page.getByRole('button', { name: '힌트', exact: true }).click();
  await expect(page.locator(`.asd-cell[data-i="${quiet}"]`)).toHaveClass(/hint-wrong/);
  await page.locator(`.asd-cell[data-i="${quiet}"]`).click(); // takes it out
  await solveStage(page, 7);
  await expect(clear.locator('.lab2-clear-stars')).toHaveAttribute('aria-label', '별 3개');
});

test('free-shape rooms and a chapter sticker on the Fold5 cover screen', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 882 });
  await openStage(page, 20);
  await solveStage(page, 20);
  await expect(page.locator('.asd-sticker')).toBeVisible();
  await expect(page.locator('.lab2-status')).toContainText('스티커');
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear.locator('.lab2-clear-stars')).toHaveAttribute('aria-label', '별 3개');
  await expect(clear.getByRole('button', { name: '다음 →', exact: true })).toBeInViewport({ ratio: 1 });
});

test('diagonal board clears on the unfolded Fold6 and on the Flip cover', async ({ page }) => {
  for (const [w, h] of [[707, 823], [360, 300]]) {
    await page.setViewportSize({ width: w, height: h });
    await openStage(page, 26);
    await expect(page.locator('.asd-diag')).toHaveCount(1);
    await solveStage(page, 26);
    await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
  }
});

test('dark mode keeps the board readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 7);
  const bg = await page.locator('.asd-tile').nth(2).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await page.screenshot({ path: 'test-results/lab2-animalsudoku-dark.png' });
});
