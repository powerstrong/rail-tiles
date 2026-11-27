import { test, expect, type Page } from '@playwright/test';
import { solve } from '../src/lab2/games/stars/model';
import { stages } from '../src/lab2/games/stars/stages';

/**
 * 한붓 별자리 on every target phone: the play screen fits with no scroll, the stars are far
 * enough apart to touch, the tools and the clear card's buttons are on screen, and a stage is
 * drawn to the end by tapping star after star (and once by dragging).
 * Set STARS_SHOTS=<dir> to also save screenshots of stages 1, 8 and 15.
 */
const GAME = '한붓 별자리';
const SHOTS = process.env.STARS_SHOTS;

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function openStage(page: Page, n: number) {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['stars'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
  await expect(page.locator('.stars-node')).toHaveCount(stages[n - 1].nodes.length);
}

async function nodeCenter(page: Page, i: number) {
  const b = (await page.locator(`.stars-node[data-i="${i}"] .stars-star`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function tapNode(page: Page, i: number) {
  const c = await nodeCenter(page, i);
  await page.mouse.click(c.x, c.y);
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Smallest on-screen distance between two stars, in CSS px. */
async function minGapPx(page: Page, count: number) {
  const pts = await Promise.all(Array.from({ length: count }, (_, i) => nodeCenter(page, i)));
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return m;
}

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: one screen, big sky, controls and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const tag = name.replace(/\s+/g, '-');
    for (const n of SHOTS ? [1, 8] : []) {
      await openStage(page, n);
      await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-s${n}.png` });
    }
    const n = 15;
    const stage = stages[n - 1];
    await openStage(page, n);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);

    const board = (await page.locator('.lab2-board-fit').boundingBox())!;
    const short = Math.min(width, height);
    if (height > 480) expect(Math.max(board.width, board.height)).toBeGreaterThanOrEqual(short * 0.75);
    // Stars are a finger apart (the touch circle around each is half the gap).
    expect(await minGapPx(page, stage.nodes.length)).toBeGreaterThanOrEqual(height > 480 ? 44 : 30);
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    if (SHOTS) {
      await tapNode(page, solve(stage)![0]);
      await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-s15.png` });
      await page.getByRole('button', { name: '처음부터' }).click();
    }

    for (const i of solve(stage)!) await tapNode(page, i);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.lab2-status')).toContainText('완성');
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-s15-clear.png` });
  });
}

test('drag one stroke without lifting the finger; no slips gives 3 stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 4);
  const seq = solve(stages[3])!;
  const first = await nodeCenter(page, seq[0]);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const i of seq.slice(1)) {
    const c = await nodeCenter(page, i);
    await page.mouse.move(c.x, c.y, { steps: 6 });
  }
  await page.mouse.up();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  await expect(page.locator('.stars-line.on')).toHaveCount(stages[3].edges.length);
  await clear.getByRole('button', { name: '목록', exact: true }).click();
  await expect(page.getByRole('button', { name: /^4\. 집자리, 별 3개/ })).toBeVisible();
});

test('getting stuck: says so, glows the start stars, and a new touch starts over; hint shows a line', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  await openStage(page, 4); // 집자리: odd stars are 2 and 3
  await expect(page.locator('.lab2-status')).toContainText('선이 3개 붙은 별');
  for (const i of [0, 1, 2, 3, 0]) await tapNode(page, i);
  await expect(page.locator('.lab2-status')).toContainText('막혔어요');
  await expect(page.locator('.stars-node.glow')).toHaveCount(2);
  await expect(page.locator('.stars-node[data-i="2"]')).toHaveClass(/glow/);
  // Undo one line, then a wrong tap is refused.
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.stars-line.on')).toHaveCount(3);
  await tapNode(page, 1); // no line 3-1
  await expect(page.locator('.lab2-status')).toContainText('이어 그려요');
  // This try started on the wrong star: the hint clears it and glows the right ones.
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.stars-line.on')).toHaveCount(0);
  await expect(page.locator('.stars-node.glow')).toHaveCount(2);
  await expect(page.locator('.lab2-status')).toContainText('반짝이는 별에서 시작');
  // From a good start the hint shows the next line.
  await tapNode(page, 3);
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.stars-line.hint')).toHaveCount(1);
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(page.locator('.stars-line.on')).toHaveCount(0);
  for (const i of solve(stages[3], 3)!) await tapNode(page, i);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('dark mode: the night sky and tools stay readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  const bg = await page.locator('.lab2-tool').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await expect(page.locator('.stars-sky')).toBeVisible();
});
