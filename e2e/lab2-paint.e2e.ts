import { test, expect, type Page } from '@playwright/test';

/**
 * 물감 병 정리 (lab game `paint`): on every target phone the play screen fits with no scroll,
 * bottles are big enough to tap, the tools and the clear card are on screen, and a stage is
 * solved by following the hint. Set PAINT_SHOTS=<dir> to also save screenshots of stages 1, 8, 15.
 */
const GAME = '물감 병 정리';
const SHOTS = process.env.PAINT_SHOTS;

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function openGame(page: Page) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['paint'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
}
const pick = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Follow the hint until solved; returns pours made. */
async function solveByHints(page: Page) {
  let n = 0;
  while (!(await page.getByRole('dialog', { name: '스테이지 완료' }).isVisible())) {
    if (await page.getByRole('button', { name: '힌트' }).isDisabled()) break;
    await page.getByRole('button', { name: '힌트' }).click();
    await page.locator('.paint-bottle[data-hint="from"]').click();
    await page.locator('.paint-bottle[data-hint="to"]').click();
    n++;
    if (n > 40) throw new Error('hint loop');
  }
  return n;
}

async function checkFits(page: Page, height: number, bottles: number) {
  const b = page.locator('.paint-bottle');
  await expect(b).toHaveCount(bottles);
  const o = await overflow(page);
  expect(o.y).toBeLessThanOrEqual(1);
  expect(o.x).toBeLessThanOrEqual(1);
  for (let i = 0; i < bottles; i++) {
    const box = (await b.nth(i).boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(height > 480 ? 44 : 32);
    await expect(b.nth(i)).toBeInViewport({ ratio: 1 });
  }
  for (const label of ['되돌리기', '처음부터', '힌트']) {
    const tool = page.getByRole('button', { name: label });
    await expect(tool).toBeInViewport({ ratio: 1 });
    expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
}

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: one screen, big bottles, tools and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openGame(page);
    if (SHOTS) {
      for (const [n, count] of [[1, 3], [8, 7]] as const) {
        await pick(page, n);
        await checkFits(page, height, count);
        await page.screenshot({ path: `${SHOTS}/${width}x${height}-s${n}.png` });
        await page.getByRole('button', { name: '스테이지 고르기' }).click();
      }
    }
    await pick(page, 15);
    await checkFits(page, height, 9);
    // The biggest bottle space is used: bottles are not a tiny strip.
    const first = (await page.locator('.paint-bottle').first().boundingBox())!;
    if (height > 480) expect(first.height).toBeGreaterThanOrEqual(Math.min(width, height) * 0.25);
    if (SHOTS) {
      await page.getByRole('button', { name: '힌트' }).click();
      await page.locator('.paint-bottle[data-hint="from"]').click();
      await page.screenshot({ path: `${SHOTS}/${width}x${height}-s15.png` });
      await page.locator('.paint-bottle[data-hint="from"]').click();
    }
    const pours = await solveByHints(page);
    expect(pours).toBe(21);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    await expect(clear.getByRole('button', { name: '끝! 목록', exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['다시', '목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    await expect(clear.locator('.lab2-clear-stars svg')).toHaveCount(3);
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${width}x${height}-s15-clear.png` });
  });
}

test('rules: wrong pours are refused, undo and reset work, three stars at par', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openGame(page);
  await pick(page, 1);
  const bottle = (n: number) => page.getByRole('button', { name: new RegExp(`^${n}번 병`) });
  await expect(page.locator('.lab2-status')).toContainText('파랑');
  // 1 = 빨강 파랑 (top 파랑), 2 = 파랑, 3 = 빨강. 파랑 onto 빨강 is refused.
  await bottle(1).click();
  await expect(bottle(1)).toHaveAttribute('aria-pressed', 'true');
  await bottle(3).click();
  await expect(page.locator('.lab2-status')).toContainText('같은 색 위에만');
  await expect(bottle(1)).toHaveAttribute('aria-label', /빨강 파랑/);
  // Good pour, then undo, then redo and finish.
  await bottle(1).click();
  await bottle(2).click();
  await expect(bottle(2)).toHaveAttribute('aria-label', /다 채움/);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(bottle(2)).not.toHaveAttribute('aria-label', /다 채움/);
  await bottle(1).click();
  await bottle(2).click();
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(bottle(1)).toHaveAttribute('aria-label', /빨강 파랑/);
  await bottle(1).click();
  await bottle(2).click();
  await bottle(3).click();
  await bottle(1).click();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  await expect(clear.getByText('완벽해요!')).toBeVisible();
  await clear.getByRole('button', { name: '다음 →' }).click();
  await expect(page.locator('.paint-bottle')).toHaveCount(3);
  await expect(page.locator('.lab2-pill')).toHaveText('2/15');
});

test('dark mode keeps bottles readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openGame(page);
  await pick(page, 4);
  const stroke = await page.locator('.paint-outline').first().evaluate((el) => getComputedStyle(el).stroke);
  expect(stroke).not.toBe('rgb(0, 0, 0)');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/dark-384x832-s4.png` });
});

test('a dead end is told right away and undo gets out of it', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 882 });
  await openGame(page);
  await pick(page, 4);
  // Stage 4: pouring 1번 (파랑 on top) into the only empty bottle leaves no way to finish.
  const bottle = (n: number) => page.getByRole('button', { name: new RegExp(`^${n}번 병`) });
  await bottle(1).click();
  await bottle(4).click();
  await expect(page.locator('.lab2-status')).toContainText('막혔어요');
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.lab2-status')).not.toContainText('막혔어요');
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.paint-bottle[data-hint="from"]')).toHaveCount(1);
});
