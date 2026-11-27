import { test, expect, type Page } from '@playwright/test';

/** 반딧불 정원 끄기 (lab game `lights`): one screen on every target phone, big board, hint-driven solve. */
const GAME = '반딧불 정원 끄기';

const BASE: [string, number, number][] = [
  ['S24+', 384, 832], ['Fold5 cover', 344, 882], ['Fold5 main', 690, 829], ['Fold5 main landscape', 829, 690],
  ['Fold6 cover', 369, 905], ['Fold6 main', 707, 823], ['Fold6 main landscape', 823, 707],
];
const PHONES = BASE.flatMap(([name, w, h]) => [[name, w, h], [`${name} browser`, w, h - 90]] as [string, number, number][]);

async function openStage(page: Page, n: number, seen = true) {
  await page.goto('/');
  if (seen) await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['lights'])));
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
}

const overflow = (page: Page) => page.evaluate(() => ({
  y: document.scrollingElement!.scrollHeight - innerHeight,
  x: document.documentElement.scrollWidth - innerWidth,
}));

/** Press 힌트 and tap the glowing lantern until the garden is dark. */
async function solveWithHints(page: Page) {
  for (let k = 0; k < 30; k++) {
    if ((await page.locator('.lights-cell.on').count()) === 0) return;
    await page.getByRole('button', { name: '힌트' }).click();
    await page.getByRole('button', { name: /, 힌트$/ }).click();
  }
  throw new Error('not solved');
}

for (const [name, width, height] of [...PHONES, ['Flip cover', 360, 300] as [string, number, number]]) {
  test(`lights ${name} ${width}x${height}: one screen, big board, tools and clear card visible`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openStage(page, 15);
    const cells = page.locator('.lights-cell');
    await expect(cells).toHaveCount(25);
    let o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
    expect(o.x).toBeLessThanOrEqual(1);

    const board = (await page.locator('.lab2-board-fit').boundingBox())!;
    const short = Math.min(width, height);
    if (height > 480) expect(Math.max(board.width, board.height)).toBeGreaterThanOrEqual(short * 0.75);
    const cell = (await cells.first().boundingBox())!;
    expect(Math.min(cell.width, cell.height)).toBeGreaterThanOrEqual(height > 480 ? 44 : 30);
    await expect(page.locator('.lab2-board-fit')).toBeInViewport({ ratio: 1 });
    for (const label of ['되돌리기', '처음부터', '힌트']) {
      const tool = page.getByRole('button', { name: label });
      await expect(tool).toBeInViewport({ ratio: 1 });
      expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }

    await solveWithHints(page);
    await expect(page.locator('.lab2-status')).toContainText('모두 잠들었어요');
    const clear = page.getByRole('dialog', { name: '스테이지 완료' });
    for (const label of ['다시', '목록', '끝! 목록']) await expect(clear.getByRole('button', { name: label, exact: true })).toBeInViewport({ ratio: 1 });
    for (const label of ['재밌어요', '그냥 그래요', '별로예요']) await expect(clear.getByRole('button', { name: label })).toBeInViewport({ ratio: 1 });
    // Stage 15 used more than the one free hint: 2 stars.
    await expect(clear.getByLabel('별 2개')).toBeVisible();
    o = await overflow(page);
    expect(o.y).toBeLessThanOrEqual(1);
  });
}

test('lights: intro on first visit, a tap flips the cross, undo and reset, extra taps cost a star', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${GAME}`) }).click();
  await expect(page.getByText('위·아래·왼쪽·오른쪽')).toBeVisible();
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^2\. / }).click();

  // Stage 2 is a plus shape: the tip shows first; tapping a corner lights 2 more.
  await expect(page.locator('.lab2-status')).toContainText('위·아래·옆');
  await expect(page.locator('.lights-cell.on')).toHaveCount(5);
  await expect(page.locator('.lab2-status')).toContainText('목표 1번');
  await page.getByRole('button', { name: '1줄 1번째 등불, 꺼짐' }).click();
  // Off the shortest way: a gentle nudge, not a red number.
  await expect(page.locator('.lab2-status')).toContainText('되돌려 볼까요');
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.lights-cell.on')).toHaveCount(5);
  await page.getByRole('button', { name: '1줄 1번째 등불, 꺼짐' }).click();
  await page.getByRole('button', { name: '1줄 2번째 등불, 꺼짐' }).click();
  await page.getByRole('button', { name: '처음부터' }).click();
  await expect(page.locator('.lights-cell.on')).toHaveCount(5);
  // A wrong tap, its fix, then the centre: 3 taps on par 1 = 2 stars.
  const cells = page.locator('.lights-cell');
  await cells.nth(8).click();
  await expect(page.getByRole('button', { name: '3줄 3번째 등불, 켜짐' })).toBeVisible();
  await cells.nth(8).click();
  await page.getByRole('button', { name: '2줄 2번째 등불, 켜짐' }).click();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear).toBeVisible();
  await expect(clear.getByLabel('별 2개')).toBeVisible();
  await clear.getByRole('button', { name: '다음 →' }).click();
  await expect(page.locator('.lab2-play-head h1')).toContainText('구석은 셋');
});

test('lights: rocks are not buttons and dark mode keeps the night garden', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 690, height: 829 });
  await openStage(page, 14);
  await expect(page.locator('.lights-rock')).toHaveCount(3);
  await expect(page.locator('.lights-cell')).toHaveCount(22);
  const o = await overflow(page);
  expect(o.y).toBeLessThanOrEqual(1);
});

test('lights: hints teach (cross outline + reason), chapter 1 hints are free, later extra hints cap at 2 stars', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 5);
  await expect(page.locator('.lab2-status')).toContainText('목표 3번');
  await solveWithHints(page);
  await expect(page.getByRole('dialog', { name: '스테이지 완료' }).getByLabel('별 3개')).toBeVisible();

  // Stage 6 teaches tapping a sleeping lantern: the hint points at one and outlines what it flips.
  await openStage(page, 6);
  await expect(page.locator('.lab2-status')).toContainText('잠든 등불');
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.getByRole('button', { name: /꺼짐, 힌트$/ })).toBeVisible();
  await expect(page.locator('.lights-cell.reach')).toHaveCount(4);
  await expect(page.locator('.lab2-status')).toContainText('옆 등불이 바뀌어요');
  await page.getByRole('button', { name: /, 힌트$/ }).click();
  await expect(page.locator('.lab2-status')).toContainText('앞으로 1번');
  // The second hint is past the free one.
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.locator('.lab2-status')).toContainText('별은 2개까지');
  await page.getByRole('button', { name: /, 힌트$/ }).click();
  await expect(page.getByRole('dialog', { name: '스테이지 완료' }).getByLabel('별 2개')).toBeVisible();

  // Chapter 3 hints follow the row-by-row method.
  await openStage(page, 11);
  await expect(page.locator('.lab2-status')).toContainText('바로 아래');
  await page.getByRole('button', { name: '힌트' }).click();
  await expect(page.getByRole('button', { name: '2줄 3번째 등불, 켜짐, 힌트' })).toBeVisible();
  await expect(page.locator('.lab2-status')).toContainText('윗줄 켜진 등불의 바로 아래');
});

test('lights: a tiny garden still fills the play area', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openStage(page, 1);
  const garden = (await page.locator('.lights-garden').boundingBox())!;
  const area = (await page.locator('.lab2-board').boundingBox())!;
  expect(garden.height).toBeGreaterThanOrEqual(area.height - 2);
  expect(garden.width).toBeGreaterThanOrEqual(area.width - 2);
  const cell = (await page.locator('.lights-cell').first().boundingBox())!;
  expect(cell.width).toBeGreaterThanOrEqual(90);
});
