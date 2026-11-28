import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expectCompletion } from './assertCompletion';

type Stage = { id: string; number: number; title: string; answer?: string; rows: number; cols: number };
const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const stages: Stage[] = [...json('../src/cloud/patterns.json'), ...json('../src/cloud/pictures.generated.json')];
const proofs = json('../src/cloud/proofs.generated.json') as { stages: { id: string; solution: { cell: number; value: number }[] }[] };
const proofOf = (n: number) => proofs.stages.find(p => p.id === stages[n - 1].id)!.solution;
const big = stages.find(s => s.number > 70 && s.rows === 10 && s.cols === 10)!;

/** Target phones, portrait CSS viewports; each also runs ~90px shorter for the browser bar. */
const PHONES: Record<string, [number, number]> = {
  'Galaxy S24+': [384, 832], 'Fold5 cover': [344, 882], 'Fold5 open': [690, 829], 'Fold5 open landscape': [829, 690],
  'Fold6 cover': [369, 905], 'Fold6 open': [707, 823], 'Fold6 open landscape': [823, 707],
};

async function open(page: Page, n: number) {
  await page.goto('/');
  await page.evaluate(({ id, previous }) => localStorage.setItem('rail-tiles:progress', JSON.stringify({ schemaVersion: 2,
    stars: Object.fromEntries(previous.map(id => [id, 1])), stories: ['cloud'], last: { world: 'cloud', stage: id },
  })), { id: stages[n - 1].id, previous: stages.slice(0, n - 1).map(s => s.id) });
  await page.reload(); await page.getByRole('button', { name: /이어하기/ }).click();
  await expect(page.locator('.cloud-board')).toBeVisible();
}
/** Paints only the picture's cells: the leftovers need no ×. */
async function finish(page: Page, n: number) {
  for (const step of proofOf(n).filter(s => s.value === 1)) await page.locator(`[data-cell="${step.cell}"]`).click();
}
async function inView(page: Page, selector: string) {
  const vp = page.viewportSize()!;
  for (const el of await page.locator(selector).filter({ visible: true }).all()) {
    const b = (await el.boundingBox())!;
    expect(b.x, selector).toBeGreaterThanOrEqual(-1); expect(b.y, selector).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, selector).toBeLessThanOrEqual(vp.width + 1); expect(b.y + b.height, selector).toBeLessThanOrEqual(vp.height + 1);
  }
}
async function onePage(page: Page) {
  expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0]);
}

for (const [phone, [width, height]] of Object.entries(PHONES)) {
  for (const [kind, h] of [['installed', height], ['browser', height - 90]] as const) {
    test(`cloud one-screen play on ${phone} (${kind} ${width}×${h})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: h }, hasTouch: true, reducedMotion: 'reduce' });
      const page = await context.newPage();
      for (const n of [1, 31, big.number]) {
        await open(page, n);
        await onePage(page);
        await inView(page, '.cloud-header button, .cloud-toolbar button, .cloud-tools button, .cloud-cell, .cloud-clue, .cloud-feedback');
        for (const button of await page.locator('.cloud-header button, .cloud-toolbar button, .cloud-tools button').filter({ visible: true }).all()) {
          const b = (await button.boundingBox())!;
          expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
        }
        const cell = (await page.locator('[data-cell="0"]').boundingBox())!;
        const s = stages[n - 1];
        // 10 columns on a 344px cover screen is the only case allowed under 32px.
        expect(cell.width).toBeGreaterThanOrEqual(s.cols >= 10 && width < 400 ? 28 : 36);
        if (width >= 600) expect(cell.width).toBeGreaterThanOrEqual(44);
        // The board uses the space: at least 85% of the limiting side.
        const board = (await page.locator('.cloud-board').boundingBox())!;
        const area = (await page.locator('.cloud-scroll').boundingBox())!;
        if (s.rows * s.cols >= 49) expect(Math.max(board.width / area.width, board.height / area.height)).toBeGreaterThan(.85);
      }
      // Clearing the 10×10 keeps the reveal, the result and its buttons on the same screen.
      await finish(page, big.number);
      const result = page.getByRole('region', { name: '스테이지 완료', exact: true });
      await expectCompletion(result);
      await expect(page.locator('.cloud-heading h1')).toHaveText(big.answer!);
      await onePage(page);
      await inView(page, '.cloud-clear button, .cloud-feedback button, .cloud-board');
      await page.screenshot({ path: `/tmp/cloud-more-shots/${phone.replace(/\W+/g, '-')}-${kind}-clear.png` });
      await context.close();
    });
  }
}

test('cloud input: drag paints a run, long press marks ×, a stroke undoes in one step, par counts cells', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 384, height: 742 }, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page, big.number);
  // Host/driver delays between pointer calls are not an intentional long press.
  // Advance the game's clock only for the holds this scenario actually requests.
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 100));
  const center = async (c: number) => { const b = (await page.locator(`[data-cell="${c}"]`).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
  const drag = async (from: number, to: number, hold = 0) => {
    const [x, y] = await center(from), [tx, ty] = await center(to);
    await page.mouse.move(x, y); await page.mouse.down();
    if (hold) await page.clock.runFor(hold);
    await page.mouse.move(tx, ty, { steps: 6 }); await page.mouse.up();
  };
  await drag(10, 19);
  for (let c = 10; c < 20; c++) await expect(page.locator(`[data-cell="${c}"]`)).toHaveAttribute('data-mark', '1');
  await expect(page.locator('.cloud-score')).toContainText('✚ 10/');
  await expect(page.getByRole('button', { name: '2행 단서 10', exact: true })).toHaveClass(/done/);
  // Down a column, over an already painted cell: only blanks change.
  await drag(0, 30);
  await expect(page.locator('.cloud-score')).toContainText('✚ 13/');
  await page.getByRole('button', { name: '↶ 되돌리기', exact: true }).click();
  await expect(page.locator('[data-cell="0"]')).toHaveAttribute('data-mark', '0');
  await expect(page.locator('[data-cell="10"]')).toHaveAttribute('data-mark', '1');
  await expect(page.locator('.cloud-score')).toContainText('✚ 10/');
  // Long press with the paint tool marks × instead, and can continue as a × stroke.
  const [x, y] = await center(22); await page.mouse.move(x, y); await page.mouse.down(); await page.clock.runFor(650); await page.mouse.up();
  await expect(page.locator('[data-cell="22"]')).toHaveAttribute('data-mark', '2');
  await drag(23, 25, 650);
  for (const c of [23, 24, 25]) await expect(page.locator(`[data-cell="${c}"]`)).toHaveAttribute('data-mark', '2');
  // Dragging back from a painted cell erases the run.
  await drag(19, 15);
  for (let c = 15; c < 20; c++) await expect(page.locator(`[data-cell="${c}"]`)).toHaveAttribute('data-mark', '0');
  // The × tool and a tap.
  await page.getByRole('button', { name: '× 빈칸', exact: true }).click();
  await page.locator('[data-cell="99"]').click();
  await expect(page.locator('[data-cell="99"]')).toHaveAttribute('data-mark', '2');
  await page.locator('[data-cell="99"]').click();
  await expect(page.locator('[data-cell="99"]')).toHaveAttribute('data-mark', '0');
  await context.close();
});

test('cloud helpers: mistake marks, auto × for finished lines, dot style and zoom are opt-in', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 344, height: 792 }, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page, big.number);
  const goal = (json('../src/cloud/pictures.generated.json') as { id: string; goal: number[] }[]).find(s => s.id === big.id)!.goal;
  const wrongCell = goal.indexOf(0);
  await page.locator(`[data-cell="${wrongCell}"]`).click();
  await expect(page.locator('.is-wrong')).toHaveCount(0);
  await page.getByRole('button', { name: /작품 모음/ }).click();
  await page.getByLabel('틀린 칸 알려주기').check();
  await page.getByLabel(/다 찬 줄은 자동으로/).check();
  await page.getByLabel(/• 로 표시/).check();
  await page.getByRole('button', { name: '메뉴 닫기', exact: true }).click();
  await expect(page.locator(`[data-cell="${wrongCell}"]`)).toHaveClass(/is-wrong/);
  await page.getByRole('button', { name: '한 줄 힌트', exact: true }).click();
  await expect(page.locator('.cloud-feedback')).toContainText('틀렸어요');
  await page.getByRole('button', { name: '↶ 되돌리기', exact: true }).click();
  // A full row finished by one stroke crosses nothing else in a 10-wide row, but a 2·2 row
  // gets its other six cells × for free (they do not count toward par).
  const row = (await page.locator('.cloud-row').allTextContents());
  const target = row.findIndex(t => t === '22');
  if (target >= 0) {
    const cells = goal.slice(target * 10, target * 10 + 10).flatMap((v, x) => v ? [target * 10 + x] : []);
    for (const c of cells) await page.locator(`[data-cell="${c}"]`).click();
    const marks = await Promise.all(Array.from({ length: 10 }, (_, x) => page.locator(`[data-cell="${target * 10 + x}"]`).getAttribute('data-mark')));
    expect(marks.filter(m => m === '2')).toHaveLength(6);
    await expect(page.locator('.cloud-score')).toContainText('✚ 4/');
    await expect(page.locator('.cloud-cell.mark-2 span').first()).toHaveText('•');
  }
  // Settings persist on this device.
  await page.reload(); await page.getByRole('button', { name: /이어하기/ }).click();
  await page.getByRole('button', { name: /작품 모음/ }).click();
  await expect(page.getByLabel('틀린 칸 알려주기')).toBeChecked();
  await page.keyboard.press('Escape');
  // 10 columns on a 344px screen: a zoom toggle gives 44px cells and the board scrolls inside.
  const zoom = page.getByRole('button', { name: '칸 크게 보기', exact: true });
  await zoom.click();
  await expect.poll(async () => (await page.locator('[data-cell="0"]').boundingBox())!.width).toBeGreaterThanOrEqual(44);
  expect(await page.locator('.cloud-scroll').evaluate(e => e.scrollWidth > e.clientWidth)).toBe(true);
  await onePage(page);
  await inView(page, '.cloud-toolbar button, .cloud-tools button');
  const rowClue = page.getByRole('button', { name: /^1행 단서/ });
  const columnClue = page.getByRole('button', { name: /^1열 단서/ });
  for (const clue of [rowClue, columnClue]) {
    const box = (await clue.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    await clue.click();
    await expect(clue).toHaveAttribute('aria-pressed', 'true');
  }
  const overview = page.getByRole('button', { name: '판 한눈에 보기', exact: true });
  const cover = page.viewportSize()!;
  await page.setViewportSize({ width: 707, height: 823 });
  await expect(overview).toBeVisible();
  await page.setViewportSize(cover);
  await overview.click();
  await expect.poll(async () => (await page.locator('[data-cell="0"]').boundingBox())!.width).toBeLessThan(44);
  await context.close();
});

test('cloud pictures: riddles hide names until cleared, every chapter opener and boss finishes, gallery fills', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  const picks = [31, 40, 41, 50, 51, 60, 61, 70, 71, 80, 81, 90, 91, 100];
  for (const n of picks) {
    const s = stages[n - 1];
    await open(page, n);
    await expect(page.locator('.cloud-heading h1')).toHaveText(`${s.title}?`);
    await expect(page.locator('.cloud-screen')).not.toContainText(s.answer!);
    await finish(page, n);
    await expect(page.getByRole('region', { name: '스테이지 완료', exact: true })).toBeVisible();
    await expect(page.locator('.cloud-heading h1')).toHaveText(s.answer!);
    await expect(page.locator('.cloud-feedback')).toContainText(`${s.answer} 완성`);
    await expect(page.locator('.cloud-clear .star-row')).toHaveAttribute('aria-label', '별 3개');
    await expect.poll(() => page.evaluate(id => JSON.parse(localStorage.getItem('rail-tiles:progress')!).stars[id], s.id)).toBe(3);
  }
  await page.getByRole('button', { name: /작품 모음/ }).click();
  // open() marks every earlier stage cleared, so the gallery holds all 100 pictures by now.
  await expect(page.locator('.cloud-gallery figure')).toHaveCount(100);
  await expect(page.locator('.cloud-gallery h2')).toHaveText('작품 모음 100 / 100');
  await expect(page.getByRole('img', { name: '달토끼 완성 작품' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('cloud stage list shows riddles, ten chapters and bosses', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 1);
  await page.getByRole('button', { name: '← 스테이지 고르기', exact: true }).click();
  await expect(page.locator('.chapter')).toHaveCount(10);
  await expect(page.locator('.stage-card.boss')).toHaveCount(10);
  await expect(page.locator('.chapter').nth(3).locator('h2')).toHaveText('동물 친구들');
  const names = await page.locator('.stage-name').allTextContents();
  expect(names.slice(30)).toEqual(stages.slice(30).map(s => s.title));
  for (const s of stages.slice(30)) expect(s.title).not.toContain(s.answer!);
});

test('cloud: a half-done board survives a reload, and the picture clears without × on the leftovers', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 384, height: 832 }, hasTouch: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await open(page, big.number);
  const fills = proofOf(big.number).filter(s => s.value === 1).map(s => s.cell);
  for (const c of fills.slice(0, 3)) await page.locator(`[data-cell="${c}"]`).tap();
  await page.getByRole('button', { name: '× 빈칸', exact: true }).tap();
  const empty = proofOf(big.number).find(s => s.value === 2)!.cell;
  await page.locator(`[data-cell="${empty}"]`).tap();
  await expect(page.locator('.cloud-score')).toContainText('✚ 3/');
  await page.reload(); await page.getByRole('button', { name: /이어하기/ }).click();
  for (const c of fills.slice(0, 3)) await expect(page.locator(`[data-cell="${c}"]`)).toHaveAttribute('data-mark', '1');
  await expect(page.locator(`[data-cell="${empty}"]`)).toHaveAttribute('data-mark', '2');
  await expect(page.locator('.cloud-score')).toContainText('✚ 3/');
  await page.getByRole('button', { name: '✚ 수놓기', exact: true }).tap();
  for (const c of fills.slice(3)) await page.locator(`[data-cell="${c}"]`).tap();
  await expect(page.getByRole('region', { name: '스테이지 완료', exact: true })).toBeVisible();
  await expect(page.locator('.cloud-clear .star-row')).toHaveAttribute('aria-label', '별 3개');
  expect(await page.evaluate(() => localStorage.getItem('rail-tiles:cloud-draft'))).toBeNull();
  await context.close();
});
