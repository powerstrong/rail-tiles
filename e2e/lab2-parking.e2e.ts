import { test as base, expect, type Page } from '@playwright/test';

/**
 * 꼬마 주차장 (lab game "parking"): on every target phone the play screen fits with no
 * scroll, the lot is large, the controls and clear card are on screen, and stages solve
 * by dragging, by keys and by following hints (hints cap the stars at 2).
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
/** The lot's label always carries the move count, whatever the status line says. */
const expectMoves = (page: Page, n: number) => expect(page.locator('.parking-lot')).toHaveAttribute('aria-label', new RegExp(`움직인 횟수 ${n},`));

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Follow the hint (press 힌트, then tap the glowing car: once shows where, once moves) until the red car is out. */
async function solveWithHints(page: Page) {
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  const hintBtn = page.getByRole('button', { name: '힌트' });
  const hinted = page.locator('.parking-car.hinted');
  for (let i = 0; i < 120; i++) {
    if (await clear.isVisible()) break;
    if (await hinted.count()) await hinted.click();
    else if (!(await hintBtn.isDisabled())) await hintBtn.click();
    else await page.waitForTimeout(50);
  }
  await expect(clear).toBeVisible();
  return clear;
}

async function checkPlayScreen(page: Page, width: number, height: number) {
  const o = await overflow(page);
  expect(o.y).toBeLessThanOrEqual(1);
  expect(o.x).toBeLessThanOrEqual(1);
  const fit = (await page.locator('.lab2-board-fit').boundingBox())!;
  expect(fit.x).toBeGreaterThanOrEqual(0);
  expect(fit.x + fit.width).toBeLessThanOrEqual(width + 1);
  expect(fit.y + fit.height).toBeLessThanOrEqual(height + 1);
  for (const label of ['되돌리기', '처음부터', '힌트']) {
    const tool = page.getByRole('button', { name: label });
    await expect(tool).toBeInViewport({ ratio: 1 });
    expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  return (await page.locator('.parking-lot').boundingBox())!;
}

for (const [name, width, height] of ALL) {
  test(`${name} ${width}x${height}: stages 1, 6, 11, 16 and 30 fit one screen with a big lot`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const short = Math.min(width, height);
    const tag = `${width}x${height}`;
    const tall = height > 480;

    for (const n of [1, 6, 11, 16, 30]) {
      if (n > 1) await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
      else await playStage(page, 1);
      await expect(page.locator('.parking-car').first()).toBeVisible();
      const lot = await checkPlayScreen(page, width, height);
      if (tall) expect(lot.width).toBeGreaterThanOrEqual(short * 0.75);
      // One cell is a car width, the touch target.
      const cols = await page.locator('.parking-lot').evaluate((el) => Number(el.getAttribute('aria-label')!.match(/주차장 (\d)/)![1]));
      const cell = lot.width / (cols + 0.84);
      expect(cell).toBeGreaterThanOrEqual(tall ? 44 : 30);
      await page.screenshot({ path: `test-results/lab2-parking-s${String(n).padStart(2, '0')}-${tag}.png` });
      if (n < 30) await page.getByRole('button', { name: '스테이지 고르기' }).click();
    }
    // Tall phones in portrait use the room above the lot for a big move count and stars.
    if (height > 700 && width < 500) await expect(page.locator('.parking-board')).toBeVisible();

    const clear = await solveWithHints(page);
    await expect(clear.getByLabel('별 2개')).toBeVisible();
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/lab2-parking-s30-clear-${tag}.png` });
  });
}

test('first visit shows the short rules once; a short push sends the red car out with 3 stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openGame(page, false);
  await expect(page.getByRole('dialog', { name: /꼬마 주차장/ })).toContainText('출구');
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^1\. / }).click();
  // A finger shows the slide until the first touch.
  await expect(page.locator('.parking-demo')).toBeVisible();
  const red = page.getByRole('button', { name: /^빨간 차/ });
  const box = (await red.boundingBox())!;
  const lot = (await page.locator('.parking-lot').boundingBox())!;
  const cell = lot.width / 4.84;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('.parking-demo')).toHaveCount(0);
  // Only one cell of the two: the road is clear, so it drives out anyway, in one move.
  await page.mouse.move(box.x + box.width / 2 + cell * 0.7, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear.getByLabel('별 3개')).toBeVisible();
  await clear.getByRole('button', { name: '다음 →', exact: true }).click();
  await expectMoves(page, 0);
});

test('drag a blocking car, undo, reset, a tap only wiggles, keys move one slide at a time', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 3);
  const car = page.locator('.parking-car[data-car="A"]');
  const box = (await car.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // A sideways drag does nothing: A only goes up and down.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 80, cy, { steps: 4 });
  await page.mouse.up();
  await expectMoves(page, 0);
  // Down one cell.
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy + box.height / 2 + 4, { steps: 6 });
  await page.mouse.up();
  await expectMoves(page, 1);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expectMoves(page, 0);
  // Keys: arrows choose where, Enter confirms, so a long slide is still one move.
  await car.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expectMoves(page, 0);
  await page.keyboard.press('Enter');
  await expectMoves(page, 1);
  await page.getByRole('button', { name: '처음부터' }).click();
  await expectMoves(page, 0);
  // A tap never moves a blocked car: it only wiggles.
  await page.getByRole('button', { name: /^빨간 차/ }).click();
  await expectMoves(page, 0);
  expect((await overflow(page)).y).toBeLessThanOrEqual(1);
});

test('extra moves dim the live stars and give fewer stars; hints cap at 2', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 2);
  const a = page.locator('.parking-car[data-car="A"]');
  const red = page.getByRole('button', { name: /^빨간 차/ });
  await expect(page.locator('.parking-board .parking-stars i.on')).toHaveCount(3);
  // Par 2. Wander: A down, up, down (3 moves), then the red car out: 4 moves = 2 stars.
  await a.focus();
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown']) {
    await page.keyboard.press(key);
    await page.keyboard.press('Enter');
  }
  await expectMoves(page, 3);
  await expect(page.locator('.parking-big.over')).toBeVisible();
  await expect(page.locator('.parking-board .parking-stars i.on')).toHaveCount(2);
  await red.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear.getByLabel('별 2개')).toBeVisible();
  await clear.getByRole('button', { name: '다시', exact: true }).click();

  // A hint: first the car glows, then a second press shows where; the status says stars stop at 2.
  await expectMoves(page, 0);
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.parking-car.hinted')).toHaveCount(1);
  await expect(page.locator('.parking-ghost')).toHaveCount(0);
  await expect(page.locator('.lab2-status')).toContainText('반짝이는 차');
  await expect(page.locator('.parking-board .parking-stars i.on')).toHaveCount(2);
  await page.locator('.parking-car.hinted').click();
  await expect(page.locator('.parking-ghost')).toHaveCount(1);
  const clear2 = await solveWithHints(page);
  await expect(clear2.getByLabel('별 2개')).toBeVisible();
});

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('a second finger never moves the car the first finger holds', async ({ page }) => {
    await page.setViewportSize({ width: 384, height: 832 });
    await playStage(page, 2);
    const a = (await page.locator('.parking-car[data-car="A"]').boundingBox())!;
    const r = (await page.getByRole('button', { name: /^빨간 차/ }).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const p1 = { x: a.x + a.width / 2, y: a.y + a.height / 2, id: 1 };
    const p2 = { x: r.x + r.width / 4, y: r.y + r.height / 2, id: 2 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p1] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p1, p2] });
    // Finger 1 rests on A; finger 2 slides down over the red car.
    for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p1, { ...p2, y: p2.y + k * 12 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p1] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expectMoves(page, 0);
    const after = (await page.locator('.parking-car[data-car="A"]').boundingBox())!;
    expect(Math.abs(after.y - a.y)).toBeLessThan(2);
    // A real one-finger touch drag still works.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p1] });
    for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...p1, y: p1.y + (k * a.height) / 10 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expectMoves(page, 1);
  });
});

test('dark mode keeps the lot and tools readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await playStage(page, 16);
  const bg = await page.locator('.lab2-tool').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await page.screenshot({ path: 'test-results/lab2-parking-dark-384x832.png' });
});
