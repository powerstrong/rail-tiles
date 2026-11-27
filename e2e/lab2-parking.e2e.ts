import { test as base, expect, type Page } from '@playwright/test';

/**
 * 꼬마 주차장 (lab game "parking"): on every target phone the play screen fits with no
 * scroll, the lot is large, the controls and clear card are on screen, and stages solve
 * by dragging and by following hints.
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

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);
const ALL: [string, number, number][] = [...PHONES, ['Flip cover', 360, 300]];

async function openGame(page: Page, seen = true) {
  await page.goto('/');
  if (seen) await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['parking'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: /^꼬마 주차장/ }).click();
}
async function playStage(page: Page, n: number) {
  await openGame(page);
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
  await expect(page.locator('.parking-car').first()).toBeVisible();
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Follow the hint (tap the glowing car) until the red car is out. */
async function solveWithHints(page: Page) {
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  const hintBtn = page.getByRole('button', { name: '힌트' });
  for (let i = 0; i < 40 && !(await hintBtn.isDisabled()); i++) {
    await hintBtn.click();
    const hinted = page.locator('.parking-car.hinted');
    if (!(await hinted.count())) break;
    await hinted.click();
  }
  await expect(clear).toBeVisible();
  return clear;
}

async function checkPlayScreen(page: Page, width: number, height: number) {
  const o = await overflow(page);
  expect(o.y).toBeLessThanOrEqual(1);
  expect(o.x).toBeLessThanOrEqual(1);
  const lot = (await page.locator('.lab2-board-fit').boundingBox())!;
  expect(lot.x).toBeGreaterThanOrEqual(0);
  expect(lot.x + lot.width).toBeLessThanOrEqual(width + 1);
  expect(lot.y + lot.height).toBeLessThanOrEqual(height + 1);
  for (const label of ['되돌리기', '처음부터', '힌트']) {
    const tool = page.getByRole('button', { name: label });
    await expect(tool).toBeInViewport({ ratio: 1 });
    expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  return lot;
}

for (const [name, width, height] of ALL) {
  test(`${name} ${width}x${height}: stages 1, 6 and 15 fit one screen with a big lot`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const short = Math.min(width, height);
    const tag = `${width}x${height}`;

    await playStage(page, 1);
    const first = await checkPlayScreen(page, width, height);
    if (height > 480) expect(first.width).toBeGreaterThanOrEqual(short * 0.75);
    await page.screenshot({ path: `test-results/lab2-parking-s01-${tag}.png` });
    await page.getByRole('button', { name: '스테이지 고르기' }).click();

    await page.getByRole('button', { name: /^6\. / }).click();
    await checkPlayScreen(page, width, height);
    await page.screenshot({ path: `test-results/lab2-parking-s06-${tag}.png` });
    await page.getByRole('button', { name: '스테이지 고르기' }).click();

    await page.getByRole('button', { name: /^15\. / }).click();
    const lot = await checkPlayScreen(page, width, height);
    if (height > 480) expect(lot.width).toBeGreaterThanOrEqual(short * 0.75);
    // 6x6 lot: one cell is a car width, the touch target.
    const cell = lot.width / 6.84;
    expect(cell).toBeGreaterThanOrEqual(height > 480 ? 44 : 30);
    await page.screenshot({ path: `test-results/lab2-parking-s15-${tag}.png` });

    const clear = await solveWithHints(page);
    await expect(clear.getByLabel('별 3개')).toBeVisible();
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/lab2-parking-s15-clear-${tag}.png` });
  });
}

test('first visit shows the rules once; drag the red car out of stage 1', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openGame(page, false);
  await expect(page.getByRole('dialog', { name: /꼬마 주차장/ })).toContainText('출구');
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^1\. / }).click();
  const red = page.getByRole('button', { name: /^빨간 차/ });
  const box = (await red.boundingBox())!;
  const lot = (await page.locator('.parking-lot').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width / 2 + (lot.width * i) / 8, box.y + box.height / 2);
  await page.mouse.up();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear.getByLabel('별 3개')).toBeVisible();
  await clear.getByRole('button', { name: '다음 →', exact: true }).click();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 0');
});

test('drag a blocking car, undo, reset, a tap only wiggles', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 2);
  const car = page.locator('.parking-car[data-car="A"]');
  const box = (await car.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // A sideways drag does nothing: A only goes up and down.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 80, cy, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 0');
  // Down one cell.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + box.height / 2 + 4, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 1');
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 0');
  // Keyboard works too.
  await car.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 1');
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 0');
  // A tap never moves a car by itself: it only wiggles.
  await page.getByRole('button', { name: /^빨간 차/ }).click();
  await expect(page.locator('.lab2-status')).toContainText('움직인 횟수 0');
  expect((await overflow(page)).y).toBeLessThanOrEqual(1);
});

test('extra moves give fewer stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 2);
  const car = page.locator('.parking-car[data-car="A"]');
  await car.focus();
  // Wander: down and back up (2 extra moves, par 2) then follow the hints.
  for (const key of ['ArrowDown', 'ArrowUp']) await page.keyboard.press(key);
  const clear = await solveWithHints(page);
  await expect(clear.getByLabel('별 2개')).toBeVisible();
});

test('dark mode keeps the lot and tools readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 6);
  const bg = await page.locator('.lab2-tool').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await page.screenshot({ path: 'test-results/lab2-parking-dark-384x832.png' });
});
