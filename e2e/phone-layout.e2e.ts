/**
 * The family's phones (docs/PHONE_LAYOUT.md): on every target screen the play screen fits
 * without scrolling: board, status and move controls all inside the viewport, touch targets
 * at least 44px, and the board a fair share of the screen. Clear cards, the route map and the
 * stage list keep their main action on screen too.
 */
import { expect, test, type Page } from '@playwright/test';
import { courses, finish, open } from './worldCourses';
import { PHONE_VIEWPORTS } from './phoneViewports';

/** A sample of worlds covering every layout family: board-and-dock, d-pad, lab and the fitted boards. */
const SAMPLE = ['train', 'ice', 'volcano', 'depot', 'bee', 'twins', 'flow', 'memory', 'coral', 'pieces', 'balance'];
/** Worlds whose clear card is checked (inline cards and the shared overlay). */
const CLEARED = ['train', 'flow', 'memory', 'bee'];
/** Everything a child presses during play. */
const CONTROLS = '.play-keep, .dock, .erupt-row, .game-head .head-actions, .game .hint-btn';

type Box = { x: number; y: number; width: number; height: number };
const inside = (b: Box, vw: number, vh: number) => b.x >= -1 && b.y >= -1 && b.x + b.width <= vw + 1 && b.y + b.height <= vh + 1;

async function noScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'no sideways scroll').toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => scrollY), 'page stays at the top').toBe(0);
}

for (const vp of PHONE_VIEWPORTS) {
  test.describe(`${vp.label} ${vp.width}×${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true });
    const portrait = vp.height > vp.width;

    test('play screens fit one screen with the board large and every control reachable', async ({ page }) => {
      for (const world of SAMPLE) {
        const course = courses.find(c => c.world === world)!;
        await open(page, course);
        // The fitted boards settle one frame after layout.
        await page.waitForTimeout(150);
        await noScroll(page);
        const board = (await page.locator(course.board).boundingBox())!;
        expect(inside(board, vp.width, vp.height), `${world}: board ${JSON.stringify(board)} inside the screen`).toBe(true);
        const share = board.width / vp.width;
        // Phones held upright: over half the width. The squarish unfolded Fold is height-bound,
        // and sideways the board shares the width with the control column.
        expect(share, `${world}: board width share`).toBeGreaterThanOrEqual(!portrait ? 0.45 : vp.width < 600 ? 0.55 : 0.5);
        const controls = page.locator(CONTROLS);
        expect(await controls.count(), `${world}: has move controls`).toBeGreaterThan(0);
        for (const group of await controls.all()) {
          if (!(await group.isVisible())) continue;
          const box = (await group.boundingBox())!;
          expect(inside(box, vp.width, vp.height), `${world}: controls ${await group.getAttribute('class')} ${JSON.stringify(box)} inside the screen`).toBe(true);
          for (const button of await group.locator('button').all()) {
            if (!(await button.isVisible())) continue;
            const b = (await button.boundingBox())!;
            expect(Math.min(b.width, b.height), `${world}: "${(await button.textContent())?.trim() || await button.getAttribute('aria-label')}" touch target`).toBeGreaterThanOrEqual(44);
          }
        }
        // The way back is on the first screen too.
        const back = page.locator('main header, .game-head').first().getByRole('button').first();
        expect(inside((await back.boundingBox())!, vp.width, vp.height), `${world}: back button`).toBe(true);
      }
    });

    test('clear cards show their stars and actions without scrolling', async ({ page }) => {
      for (const world of CLEARED) {
        const course = courses.find(c => c.world === world)!;
        await open(page, course);
        const result = await finish(page, course, 0);
        await expect(result.getByRole('button', { name: '다음 스테이지 →', exact: true })).toBeVisible({ timeout: 5_000 });
        await expect.poll(async () => {
          for (const part of [result.locator('.result-stars'), ...(await result.getByRole('button').all())]) {
            const box = await part.boundingBox();
            if (!box || !inside(box, vp.width, vp.height)) return false;
          }
          return true;
        }, { message: `${world}: clear card inside the screen` }).toBe(true);
      }
    });

    test('route map and stage list keep their main action on screen', async ({ page }) => {
      const train = courses.find(c => c.world === 'train')!;
      await page.goto('/');
      const ids = train.stages.slice(0, 13).map(s => s.id);
      await page.evaluate((ids) => localStorage.setItem('rail-tiles:progress', JSON.stringify({ schemaVersion: 2, stars: Object.fromEntries(ids.map(id => [id, 2])), stories: ['train'] })), ids);
      await page.reload();
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      const go = page.getByRole('button', { name: '놀러 가기', exact: true });
      await expect(go).toBeVisible();
      expect(inside((await go.boundingBox())!, vp.width, vp.height)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await go.click();
      const next = page.getByRole('button', { name: /^다음 판 바로 하기/ });
      await expect(next).toBeVisible();
      expect(inside((await next.boundingBox())!, vp.width, vp.height), 'next-stage button on screen').toBe(true);
      // The list opens at the next stage, not at the top of a long world.
      const card = page.locator('[data-stage-index="13"]');
      expect(inside((await card.boundingBox())!, vp.width, vp.height), 'next stage card on screen').toBe(true);
      await next.click();
      await expect(page.locator('svg.board')).toBeVisible();
    });
  });
}
