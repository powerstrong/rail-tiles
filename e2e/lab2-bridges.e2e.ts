import { test, expect, type Page } from '@playwright/test';
import { STAGES } from '../src/lab2/games/bridges/stages';
import { logicSolve, parse } from '../src/lab2/games/bridges/model';

/**
 * 섬 다리 놓기 on every target phone: the play screen fits with no scroll, the board is large,
 * islands stay tappable, the tools and the clear card's buttons are on screen, the finished
 * board stays visible above the clear card, and a stage is solved by tapping islands (and by
 * dragging). Also: a tap on a bridge takes one away, open sea never builds, the split dead end
 * is explained, and the same hint is not charged twice.
 * BRIDGES_SHOTS=<dir> also saves screenshots there.
 */
const GAME = '섬 다리 놓기';

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);
const FLIP: [string, number, number] = ['Flip cover', 360, 300];
const idx = (id: string) => STAGES.findIndex((s) => s.id === id);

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

const tapPair = async (page: Page, a: number, b: number) => {
  await page.locator(`[data-island="${a}"]`).click();
  await page.locator(`[data-island="${b}"]`).click();
};

/** Solves a stage by tapping one island and then the other, once per bridge. */
async function solveByTaps(page: Page, index: number) {
  const p = parse(STAGES[index].rows);
  const answer = logicSolve(p)!;
  for (const e of p.edges) for (let k = 0; k < answer[e.id]; k++) await tapPair(page, e.a, e.b);
}

/** Taps the middle of a built bridge. */
async function tapBridge(page: Page, edge: number) {
  const box = (await page.locator(`.bridges-bridge[data-edge="${edge}"]`).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

for (const [name, width, height] of [...PHONES, FLIP]) {
  test(`${name} ${width}x${height}: one screen, big board, tools and clear card visible`, async ({ page }) => {
    test.setTimeout(360_000);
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
    expect(cell).toBeGreaterThanOrEqual(height > 480 ? 44 : 24);
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // above the board the status stays one line high (hint text never pushes the board down)
    const status = (await page.locator('.lab2-status').boundingBox())!;
    await page.getByRole('button', { name: '힌트' }).click();
    await expect(page.locator('.lab2-status')).toContainText('💡');
    if (status.y + status.height <= board.y && status.x < board.x + board.width && status.x + status.width > board.x) {
      expect((await page.locator('.lab2-status').boundingBox())!.height).toBeLessThanOrEqual(status.height + 1);
      expect((await page.locator('.lab2-board-fit').boundingBox())!.y).toBeCloseTo(board.y, 0);
    }

    await solveByTaps(page, last);
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    await expect(clear.locator('.star-row svg')).toHaveCount(3);
    expect((await overflow(page)).y).toBeLessThanOrEqual(1);
    // the finished board is not hidden under the clear card
    await page.waitForTimeout(900);
    const svg = (await page.locator('.bridges-svg').boundingBox())!;
    const card = (await clear.boundingBox())!;
    const sameColumns = card.x < svg.x + svg.width && card.x + card.width > svg.x;
    if (sameColumns && height > 480) expect(svg.y + svg.height).toBeLessThanOrEqual(card.y + 2);
  });
}

test('drag builds, dragging again makes it double, a tap on a bridge takes one away', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await open(page, 1);
  await expect(page.locator('.lab2-status')).toContainText('끌어');
  const drag = async () => {
    const a = (await page.locator('[data-island="0"]').boundingBox())!;
    const b = (await page.locator('[data-island="1"]').boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2 + a.width / 2, a.y + a.height / 2, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
    await page.mouse.up();
  };
  await drag();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' }).locator('.star-row svg')).toHaveCount(3);

  // stage 2: one bridge, tap it away, then drag twice for a double
  await page.getByRole('button', { name: '다음 →' }).click();
  await tapPair(page, 0, 1);
  await expect(page.locator('.bridges-bridge')).toHaveAttribute('data-count', '1');
  await expect(page.locator('.bridges-left circle')).toHaveCount(2);
  await tapBridge(page, 0);
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
  await drag();
  await drag();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // mistakes fixed by hand never cost a star
  await expect(clear.locator('.star-row')).toHaveAttribute('aria-label', '별 3개');
});

test('open sea never builds a bridge', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await open(page, idx('2-4') + 1);
  const p = parse(STAGES[idx('2-4')].rows);
  const svg = (await page.locator('.bridges-svg').boundingBox())!;
  const [, , cols, rows] = (await page.locator('.bridges-svg').getAttribute('viewBox'))!.split(' ').map(Number);
  expect(cols).toBe(p.w);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (p.at[r * p.w + c] !== -1) continue;
      await page.mouse.click(svg.x + ((c + 0.5) / cols) * svg.width, svg.y + ((r + 0.5) / rows) * svg.height);
    }
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
});

test('split dead end is explained; the hint says "only one" and stays until fixed; same hint is free', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  await open(page, idx('1-4') + 1);
  const p = parse(STAGES[idx('1-4')].rows);
  // top pair double, bottom pair single: every island full but two groups
  const top = p.edges.find((e) => e.horiz && p.islands[e.a].r === 0)!;
  const bottom = p.edges.find((e) => e.horiz && p.islands[e.a].r === 2)!;
  await tapPair(page, top.a, top.b);
  await tapPair(page, top.a, top.b);
  await tapPair(page, bottom.a, bottom.b);
  await expect(page.locator('.lab2-status')).toContainText('나뉘었어요');
  await expect(page.locator('.bridges-island.apart')).toHaveCount(2);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' })).toHaveCount(0);

  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.lab2-status')).toContainText('하나만');
  await expect(page.locator(`.bridges-bridge.wrong[data-edge="${top.id}"]`)).toHaveCount(1);
  await page.waitForTimeout(2300); // a hint does not fade away on a timer
  await expect(page.locator('.lab2-status')).toContainText('하나만');
  await page.getByRole('button', { name: '힌트' }).click(); // same advice again: free
  await tapBridge(page, top.id);
  await expect(page.locator(`.bridges-bridge[data-edge="${top.id}"]`)).toHaveAttribute('data-count', '1');
  await expect(page.locator('.bridges-bridge.wrong')).toHaveCount(0);
  await expect(page.locator('.lab2-status')).not.toContainText('하나만');
  // the bottom pair is not in the answer at all: tap it away, then the two verticals
  await tapBridge(page, bottom.id);
  await expect(page.locator(`.bridges-bridge[data-edge="${bottom.id}"]`)).toHaveCount(0);
  for (const e of p.edges.filter((x) => !x.horiz)) await tapPair(page, e.a, e.b);
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  // one hint used (pressed twice) = two stars
  await expect(clear.locator('.star-row')).toHaveAttribute('aria-label', '별 2개');
});

test('undo, reset and hint with a reason', async ({ page }) => {
  await page.setViewportSize({ width: 344, height: 792 });
  await open(page, idx('2-3') + 1);
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.bridges-ghost.hint')).toHaveCount(1);
  await expect(page.locator('.lab2-status')).toContainText('💡');
  // follow the hint: the two glowing islands
  const ids = await page.locator('.bridges-island.glow').evaluateAll((els) => els.map((e) => e.getAttribute('data-island')));
  expect(ids).toHaveLength(2);
  await tapPair(page, Number(ids[0]), Number(ids[1]));
  await expect(page.locator('.bridges-bridge')).toHaveCount(1);
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
  await tapPair(page, Number(ids[0]), Number(ids[1]));
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(page.locator('.bridges-bridge')).toHaveCount(0);
});

test('rocks and ? islands are drawn; a ? island turns green with one bridge', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await open(page, idx('3-1') + 1);
  await expect(page.locator('.bridges-rock')).toHaveCount(1);
  await expect(page.locator('.lab2-status')).toContainText('바위');
  await open(page, idx('4-1') + 1);
  const p = parse(STAGES[idx('4-1')].rows);
  const q = p.islands.find((i) => i.q)!;
  await expect(page.locator('.bridges-island.q')).toHaveCount(1);
  await expect(page.locator('.bridges-island.q .bridges-num')).toHaveText('?');
  const e = p.edges[p.byIsland[q.id][0]];
  await tapPair(page, e.a, e.b);
  await expect(page.locator('.bridges-island.q.full')).toHaveCount(1);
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
      for (const id of ['1-4', '3-3', '4-4', '6-5']) {
        const n = idx(id) + 1;
        await open(page, n);
        if (id === '3-3') await page.getByRole('button', { name: '힌트' }).click();
        if (id === '1-4') {
          const p = parse(STAGES[n - 1].rows);
          const top = p.edges.find((e) => e.horiz && p.islands[e.a].r === 0)!;
          const bottom = p.edges.find((e) => e.horiz && p.islands[e.a].r === 2)!;
          await tapPair(page, top.a, top.b);
          await tapPair(page, top.a, top.b);
          await tapPair(page, bottom.a, bottom.b);
        }
        await page.screenshot({ path: `${SHOTS}/${width}x${height}-${id}.png` });
        if (id === '6-5') {
          await solveByTaps(page, n - 1);
          await page.waitForTimeout(1600);
          await page.screenshot({ path: `${SHOTS}/${width}x${height}-${id}-clear.png` });
        }
      }
    });
  }
}
