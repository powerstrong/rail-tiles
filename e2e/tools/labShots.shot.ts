/**
 * Screenshots of the 실험실 and the cloud nonogram on every target phone (not a test: run with
 * `PW_PORT=… SHOTS=dir npx playwright test -c e2e/tools/shots.config.ts labShots`).
 * Prints METRIC lines with the board size and any page scroll.
 */
import { test, type Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { PHONE_VIEWPORTS } from '../phoneViewports';

const dir = process.env.SHOTS ?? '/tmp/phone-shots';
const DARK = !!process.env.DARK; // DARK=1: the same shots in the dark theme (files end in -dark).
const sfx = DARK ? '-dark' : '';
mkdirSync(dir, { recursive: true });
const GAMES = readdirSync(new URL('../../src/lab2/games', import.meta.url)).filter(g => !g.startsWith('_'));
const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const cloud: { id: string; number: number; rows: number; cols: number }[] = [...json('../../src/cloud/patterns.json'), ...json('../../src/cloud/pictures.generated.json')];
const small = cloud.find(s => s.rows === 5)!;
const big = [...cloud].reverse().find(s => s.rows === 10 && s.cols === 10)!;

const metric = async (page: Page, tag: string, board: string) => {
  const m = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const b = el ? el.getBoundingClientRect() : { x: 0, y: 0, width: 0, height: 0 };
    const off = Array.from(document.querySelectorAll('button')).filter(e => { const r = e.getBoundingClientRect(); return r.height && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1); }).map(e => (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 16));
    return { scroll: document.documentElement.scrollHeight - innerHeight, sx: document.documentElement.scrollWidth - innerWidth, board: [b.x, b.y, b.width, b.height].map(Math.round), off };
  }, board);
  console.log(`METRIC ${tag} scroll=${m.scroll} sx=${m.sx} board=${m.board.join(',')} off=${JSON.stringify(m.off)}`);
};

for (const vp of PHONE_VIEWPORTS) {
  test.describe(vp.label, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    test.beforeEach(async ({ page }) => { if (DARK) await page.addInitScript(() => localStorage.setItem('rail-tiles:theme', 'dark')); });
    test('lab list + cloud', async ({ page }) => {
      await page.goto('/');
      await page.evaluate((g) => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(g)), GAMES);
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      await page.getByRole('button', { name: /^실험실/ }).click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${dir}/${vp.label}--lab-list${sfx}.png` });
      await metric(page, `${vp.label} lab-list`, '.lab2-cards');
      for (const n of [small.number, big.number]) {
        const id = cloud[n - 1].id;
        await page.goto('/');
        await page.evaluate(({ id, previous }) => localStorage.setItem('rail-tiles:progress', JSON.stringify({ schemaVersion: 2,
          stars: Object.fromEntries(previous.map(id => [id, 1])), stories: ['cloud'], last: { world: 'cloud', stage: id } })), { id, previous: cloud.slice(0, n - 1).map(s => s.id) });
        await page.reload();
        await page.getByRole('button', { name: /이어하기/ }).click();
        await page.locator('.cloud-board').waitFor();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${dir}/${vp.label}--cloud-${cloud[n - 1].rows}x${cloud[n - 1].cols}${sfx}.png` });
        await metric(page, `${vp.label} cloud${cloud[n - 1].rows}`, '.cloud-board');
      }
    });
    for (const g of GAMES) {
      test(`lab ${g}`, async ({ page }) => {
        await page.goto('/');
        await page.evaluate((gs) => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(gs)), GAMES);
        await page.getByRole('button', { name: '시작하기', exact: true }).click();
        await page.getByRole('button', { name: /^실험실/ }).click();
        const cards = page.locator('.lab2-card-open');
        await cards.first().waitFor();
        const n = await cards.count();
        // open this game's card (cards are sorted by order, so find by game id through the play attribute)
        for (let i = 0; i < n; i++) {
          await cards.nth(i).click();
          await page.locator('.lab2-stage-btn').first().waitFor();
          await page.locator('.lab2-stage-btn').first().click();
          const id = await page.locator('main[data-lab-game]').getAttribute('data-lab-game');
          if (id === g) break;
          await page.getByRole('button', { name: '스테이지 고르기' }).click();
          await page.getByRole('button', { name: '실험실로' }).click();
        }
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${dir}/${vp.label}--lab-${g}-1${sfx}.png` });
        await metric(page, `${vp.label} ${g} first`, '.lab2-board-fit');
        await page.getByRole('button', { name: '스테이지 고르기' }).click();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${dir}/${vp.label}--lab-${g}-list${sfx}.png` });
        await page.locator('.lab2-stage-btn').last().click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${dir}/${vp.label}--lab-${g}-last${sfx}.png` });
        await metric(page, `${vp.label} ${g} last`, '.lab2-board-fit');
      });
    }
  });
}
