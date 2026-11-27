import { test, expect, type Page } from '@playwright/test';
import { solve } from '../src/lab2/games/stars/model';
import { stages } from '../src/lab2/games/stars/stages';

/**
 * 한붓 별자리 on every target phone: the play screen fits with no scroll, the night sky fills the
 * board area right down to the tools, the stars are far enough apart to touch, the tools and the
 * clear card's buttons are on screen, and the finished picture stays visible above the clear card.
 * Then the rules: stuck counting, undo, hints, arrows, locks and the fixed start star.
 * Set STARS_SHOTS=<dir> to also save screenshots.
 */
const GAME = '한붓 별자리';
const SHOTS = process.env.STARS_SHOTS;
const num = (id: string) => stages.findIndex((s) => s.id === id) + 1;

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

/** Bounding box of all stars on screen. */
async function picture(page: Page, count: number) {
  const pts = await Promise.all(Array.from({ length: count }, (_, i) => nodeCenter(page, i)));
  return { top: Math.min(...pts.map((p) => p.y)), bottom: Math.max(...pts.map((p) => p.y)) };
}

const lines = (page: Page) => page.locator('.stars-line.on');
const status = (page: Page) => page.locator('.lab2-status');

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`${name} ${width}x${height}: one screen, big sky, controls and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const tag = name.replace(/\s+/g, '-');
    for (const id of SHOTS ? ['s1', 's4', 'a3', 'k4'] : []) {
      await openStage(page, num(id));
      await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-${id}.png` });
    }
    const n = stages.length;
    const stage = stages[n - 1];
    await openStage(page, n);
    const o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);

    const sky = (await page.locator('.stars-board').boundingBox())!;
    const short = Math.min(width, height);
    if (height > 480) expect(Math.max(sky.width, sky.height)).toBeGreaterThanOrEqual(short * 0.8);
    // Stars are a finger apart (the touch circle around each is half the gap).
    expect(await minGapPx(page, stage.nodes.length)).toBeGreaterThanOrEqual(height > 480 ? 44 : 30);
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // Portrait: the tools sit right under the sky (no empty band to reach across).
    const tool = (await page.getByRole('button', { name: '되돌리기' }).boundingBox())!;
    if (tool.y > sky.y + sky.height - 1) expect(tool.y - (sky.y + sky.height)).toBeLessThanOrEqual(24);
    if (SHOTS) {
      await tapNode(page, solve(stage)![0]);
      await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-s15.png` });
      await page.getByRole('button', { name: '처음부터' }).click();
    }

    for (const i of solve(stage)!) await tapNode(page, i);
    await expect(status(page)).toContainText('완성');
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    if (height > 480) {
      // The finished constellation stays in view above the card.
      await page.waitForTimeout(600);
      const card = (await clear.boundingBox())!;
      const pic = await picture(page, stage.nodes.length);
      expect(pic.bottom).toBeLessThanOrEqual(card.y);
      expect(pic.top).toBeGreaterThanOrEqual(0);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${tag}-${width}x${height}-s15-clear.png` });
  });
}

test('the finished picture shines before the clear card comes up', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  for (const i of solve(stages[0])!) await tapNode(page, i);
  await expect(page.locator('.stars-picture')).toBeVisible();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('drag one stroke without lifting the finger; no slips gives 3 stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  const n = num('s4');
  await openStage(page, n);
  await expect(page.locator('.stars-deg')).toHaveCount(5);
  const seq = solve(stages[n - 1])!;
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
  await expect(lines(page)).toHaveCount(stages[n - 1].edges.length);
  await clear.getByRole('button', { name: '목록', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${n}\\. 집자리, 별 3개`) })).toBeVisible();
});

test('a drag that ends on a star with no line to it says so', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, num('s4')); // 집자리: no line 2-0
  const a = await nodeCenter(page, 2);
  const b = await nodeCenter(page, 0);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(status(page)).toContainText('이어진 별');
  await expect(lines(page)).toHaveCount(0);
});

test('stuck: one slip only, a bubble on the board, a touch never wipes the drawing, undo goes back one line', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  const n = num('s4');
  await openStage(page, n); // 집자리: odd stars are 2 and 3
  await expect(status(page)).toContainText('홀수');
  for (const i of [0, 1, 2]) await tapNode(page, i);
  // Easy chapters warn before the dead end.
  await expect(status(page)).toContainText('막힐 것 같아요');
  await expect(page.locator('.stars-bubble')).toBeVisible();
  await tapNode(page, 3);
  await tapNode(page, 0);
  await expect(status(page)).toContainText('막혔어요');
  await expect(page.locator('.stars-bubble')).toContainText('막혔어요');
  await expect(page.locator('.stars-node.glow')).toHaveCount(2);
  // A star that is not a start star does not wipe four lines.
  await tapNode(page, 1);
  await expect(lines(page)).toHaveCount(4);
  // Undo goes back one line; walking into the very same dead end again is not a new slip.
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(lines(page)).toHaveCount(3);
  await tapNode(page, 0);
  await expect(lines(page)).toHaveCount(4);
  // A glowing start star starts over; undo brings the old drawing back without a new slip.
  await tapNode(page, 2);
  await expect(lines(page)).toHaveCount(0);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(lines(page)).toHaveCount(4);
  // Hint while stuck is free: it rolls back to the start and glows the right stars.
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(lines(page)).toHaveCount(0);
  await expect(status(page)).toContainText('반짝이는 별에서 시작');
  for (const i of solve(stages[n - 1], 3)!) await tapNode(page, i);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // One stuck try (counted once, even when re-entered twice) is forgiven: still 3 stars.
  await clear.getByRole('button', { name: '목록', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`^${n}\\. 집자리, 별 3개`) })).toBeVisible();
});

test('hint after a rewind, then undo removes one more line (not the hint\'s erased lines)', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  const n = num('s5');
  await openStage(page, n); // 리본자리: 1→4→2→3→4 strands the left loop
  for (const i of [1, 4, 2, 3, 4]) await tapNode(page, i);
  await expect(status(page)).toContainText('막혔어요');
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(lines(page)).toHaveCount(2);
  await expect(page.locator('.stars-line.hint')).toHaveCount(1);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(lines(page)).toHaveCount(1);
});

test('arrows: a one-way line refuses the wrong way', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  const n = num('a1');
  const s = stages[n - 1];
  await openStage(page, n); // 깃발자리: the pole points down 1→3→4
  await expect(status(page)).toContainText('화살표');
  await expect(page.locator('.stars-arrow')).toHaveCount(s.arrows!.length);
  await tapNode(page, 4);
  await tapNode(page, 3); // 3→4 points away from 4
  await expect(status(page)).toContainText('화살표 쪽으로만');
  await expect(lines(page)).toHaveCount(0);
  await page.getByRole('button', { name: '처음부터' }).click();
  for (const i of solve(s)!) await tapNode(page, i);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('locks: the locked line opens after its key line', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  const n = num('k2');
  const s = stages[n - 1];
  await openStage(page, n); // 나무자리: line 1-5 opens after line 1-3
  await expect(page.locator('[data-mark="lock"]')).toHaveCount(1);
  await expect(page.locator('[data-mark="key"]')).toHaveCount(1);
  await tapNode(page, 5);
  await tapNode(page, 1);
  await expect(status(page)).toContainText('🔑');
  await expect(lines(page)).toHaveCount(0);
  await page.getByRole('button', { name: '처음부터' }).click();
  for (const i of solve(s)!) await tapNode(page, i);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('a fixed start star: drawing starts only at 🚀', async ({ page }) => {
  await page.setViewportSize({ width: 690, height: 829 });
  const n = num('m2');
  const s = stages[n - 1];
  await openStage(page, n);
  await expect(page.locator('.stars-rocket')).toHaveCount(1);
  await tapNode(page, 0);
  await expect(status(page)).toContainText('🚀');
  await expect(page.locator('.stars-node.cur')).toHaveCount(0);
  for (const i of solve(s)!) await tapNode(page, i);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
});

test('dark mode: the night sky and tools stay readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  const bg = await page.locator('.lab2-tool').first().evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe('rgb(255, 250, 241)');
  await expect(page.locator('.stars-board')).toBeVisible();
  expect(await page.locator('.stars-board').evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('gradient');
});
