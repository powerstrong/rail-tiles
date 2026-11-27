/**
 * Screenshots of every official world on every target phone (not a test: run with
 * `PW_PORT=… SHOTS=dir npx playwright test -c e2e/tools/shots.config.ts`).
 */
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { courses, finish, open } from '../worldCourses';
import { PHONE_VIEWPORTS } from '../phoneViewports';

const dir = process.env.SHOTS ?? '/tmp/phone-shots';
const only = process.env.SHOT_WORLDS?.split(',');
mkdirSync(dir, { recursive: true });

for (const vp of PHONE_VIEWPORTS) {
  test.describe(vp.label, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    test('title, map, stage list', async ({ page }) => {
      await page.goto('/');
      await page.screenshot({ path: `${dir}/${vp.label}--0title.png` });
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/${vp.label}--1map.png` });
      const ids = courses[0].stages.slice(0, 13).map(s => s.id);
      await page.evaluate((ids) => localStorage.setItem('rail-tiles:progress', JSON.stringify({ schemaVersion: 2, stars: Object.fromEntries(ids.map(id => [id, 2])), stories: ['train', 'ice'] })), ids);
      await page.reload();
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${dir}/${vp.label}--2list.png` });
      await page.screenshot({ path: `${dir}/${vp.label}--2list-full.png`, fullPage: true });
    });
    for (const course of courses.filter(c => !only || only.includes(c.world))) {
      test(course.world, async ({ page }) => {
        await open(page, course);
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${dir}/${vp.label}--${course.world}-play.png` });
        const metrics = await page.evaluate((sel) => {
          const b = document.querySelector(sel)!.getBoundingClientRect();
          const keeps = Array.from(document.querySelectorAll<HTMLElement>('.play-keep, .dock, .erupt-row, .game .status-row')).map(e => e.getBoundingClientRect()).filter(r => r.height);
          const low = Math.max(0, ...keeps.map(r => r.bottom));
          return { scroll: document.documentElement.scrollHeight - innerHeight, low: Math.round(low), board: [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] };
        }, course.board);
        console.log(`METRIC ${vp.label} ${course.world} play scroll=${metrics.scroll} board=${metrics.board.join(',')} low=${metrics.low} vh=${vp.height}`);
        const result = await finish(page, course, 0);
        await page.waitForTimeout(1600);
        await page.screenshot({ path: `${dir}/${vp.label}--${course.world}-clear.png` });
        const off = await result.getByRole('button').evaluateAll(bs => bs.filter(b => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight || r.top < 0; }).map(b => b.textContent));
        console.log(`METRIC ${vp.label} ${course.world} clear offscreen=${JSON.stringify(off)}`);
        expect(true).toBe(true);
      });
    }
  });
}
