/**
 * Graphics regression capture. Progress is seeded only
 * in isolated browser contexts. Run after npm run build:
 * PW_PORT=4392 SHOTS=/data/projects/rt_gfx/shots/after npx playwright test -c e2e/tools/shots.config.ts gfxShots
 */
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { courses, data, finish, open, type Course } from '../worldCourses';
import { PHONE_VIEWPORTS } from '../phoneViewports';

const dir = process.env.SHOTS ?? '/tmp/rail-tiles-gfx';
mkdirSync(dir, { recursive: true });
const phones = PHONE_VIEWPORTS.filter(v => ['s24plus-app', 'fold6-main-app'].includes(v.label));
const themes = ['light', 'dark'] as const;
const labs = [
  ['lights', '반딧불 정원 끄기'], ['tents', '숲속 캠핑'],
  ['animalsudoku', '동물 친구 스도쿠'], ['bridges', '섬 다리 놓기'],
  ['parking', '꼬마 주차장'], ['treasure', '보물섬 탐험'],
  ['paint', '물감 병 정리'], ['stars', '한붓 별자리'],
] as const;

async function shot(page: Page, prefix: string, name: string, fullPage = false) {
  await page.locator('.screen-loading').waitFor({ state: 'detached' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.art-image > img')).flatMap(img => {
      const { width, height, top, bottom } = img.getBoundingClientRect();
      return width && height && bottom > 0 && top < innerHeight ? [img.decode().catch(() => {})] : [];
    }));
  });
  await page.waitForTimeout(180);
  const file = `${prefix}--${name}${fullPage ? '-full' : ''}`;
  // Reduced motion shortens duration but existing CSS still has delayed stars.
  // Finish finite CSS animations for settled stills; motion samples keep them.
  await page.screenshot({ path: `${dir}/${file}.png`, fullPage, animations: prefix.includes('--motion') ? 'allow' : 'disabled' });
  const metrics = await page.evaluate(() => {
    const rect = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const visible = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
    };
    return {
      viewport: [innerWidth, innerHeight], theme: document.documentElement.dataset.theme,
      scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
      bodyFont: getComputedStyle(document.body).fontFamily,
      boards: [...document.querySelectorAll('svg.board, .board-first, .lab2-board-fit, .cloud-board, .balance-scales, .coral-ocean, .pieces-canvas, .memory-board, .flow-cloth, .lb-bee-frame, .lb-forest-pair')].map(e => ({ selector: e.getAttribute('class'), ...rect(e) })),
      smallTargets: [...document.querySelectorAll('button, [role="button"], [role="radio"]')].filter(e => visible(e) && !e.hasAttribute('disabled')).map(e => ({ name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 60), ...rect(e) })).filter(r => r.w < 44 || r.h < 44),
    };
  });
  writeFileSync(`${dir}/${file}.json`, JSON.stringify(metrics, null, 2));
}

async function seed(page: Page, progress: object) {
  await page.goto('/');
  await page.evaluate(p => localStorage.setItem('rail-tiles:progress', JSON.stringify(p)), progress);
  await page.reload();
}

async function enterPlay(page: Page, c: Course, prefix: string) {
  await seed(page, { schemaVersion: 2, stars: {}, stories: [c.world], last: { world: c.world, stage: c.stages[0].id } });
  await page.getByRole('button', { name: /이어하기|다음 퍼즐/ }).click();
  const intro = page.locator('.intro-overlay');
  if (await intro.count()) {
    await shot(page, prefix, `${c.world}-intro`);
    await intro.getByRole('button').last().click();
  }
  await expect(page.locator(c.board)).toBeVisible();
}

async function labList(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: /^실험실/ }).click();
  await expect(page.locator('.lab2-card')).toHaveCount(labs.length);
}

for (const vp of phones) for (const theme of themes) {
  const prefix = `${vp.label}--${theme}`;
  test.describe(prefix, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, colorScheme: theme });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(({ theme }) => {
        localStorage.setItem('rail-tiles:theme', theme);
      }, { theme });
    });

    test('title map and extras', async ({ page }) => {
      await page.goto('/');
      await shot(page, prefix, '00-title-new');
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      await shot(page, prefix, '01-map-new');
      const ids = courses.flatMap(c => c.stages.slice(0, 13).map(s => s.id));
      await seed(page, { schemaVersion: 2, stars: Object.fromEntries(ids.map(id => [id, 2])), stories: courses.map(c => c.world), last: { world: 'train', stage: courses[0].stages[13].id } });
      await shot(page, prefix, '02-title-resume');
      await page.getByRole('button', { name: /기차 꾸미기/ }).click();
      await expect(page.locator('.garage-showcase')).toBeVisible();
      await shot(page, prefix, '03-garage');
      await shot(page, prefix, '03-garage', true);
      await page.goto('/');
      await page.getByRole('button', { name: /기록 지키기/ }).click();
      await expect(page.locator('main.select')).toBeVisible();
      await shot(page, prefix, '04-save');
      await page.goto('/');
      await page.getByRole('button', { name: /시작하기|노선도 보기/ }).click();
      await page.locator('.route-scroll').evaluate(e => { e.scrollTop = 0; });
      await shot(page, prefix, '05-map-open-top');
      await page.locator('.route-scroll').evaluate(e => { e.scrollTop = (e.scrollHeight - e.clientHeight) / 2; });
      await shot(page, prefix, '06-map-open-middle');
      await page.locator('.route-scroll').evaluate(e => { e.scrollTop = e.scrollHeight; });
      await shot(page, prefix, '07-map-open-bottom');
      await page.getByRole('button', { name: /^게시판:/ }).click();
      await page.getByRole('button', { name: '보러 가기', exact: true }).click();
      await page.waitForTimeout(900);
      await shot(page, prefix, '08-daily-board');
    });

    for (const c of courses) test(`world ${c.world}`, async ({ page }) => {
      await enterPlay(page, c, prefix);
      await page.getByRole('button', { name: /스테이지 (목록|고르기)/ }).first().click();
      await page.getByRole('button', { name: '이야기 다시 보기', exact: true }).click();
      await expect(page.locator('.story-bubble.shown')).toBeVisible();
      await shot(page, prefix, `${c.world}-story-1`);
      await page.getByRole('button', { name: '다음 ▶', exact: true }).click();
      await page.getByRole('button', { name: '다음 ▶', exact: true }).click();
      await shot(page, prefix, `${c.world}-story-3`);
      await page.getByRole('button', { name: '출발!', exact: true }).click();
      await page.evaluate(() => scrollTo(0, 0));
      await shot(page, prefix, `${c.world}-select`);
      await page.locator('[data-stage-index="0"]').click();
      const intro = page.locator('.intro-overlay');
      if (await intro.count()) await intro.getByRole('button').last().click();
      await expect(page.locator(c.board)).toBeVisible();
      await shot(page, prefix, `${c.world}-play-1`);
      const result = await finish(page, c, 0);
      await page.waitForTimeout(1400);
      await shot(page, prefix, `${c.world}-clear-1`);
      await expect(result).toBeVisible();
    });

    test('lab list and ratings', async ({ page }) => {
      await labList(page);
      await shot(page, prefix, 'lab-list');
      await shot(page, prefix, 'lab-list', true);
      await page.getByRole('button', { name: /평가 모아 보기/ }).click();
      await shot(page, prefix, 'lab-ratings');
    });

    test('assembled memory atlas and selected detail', async ({ page }) => {
      const memory = courses.find(course => course.world === 'memory')!;
      await seed(page, {
        schemaVersion: 2,
        stars: Object.fromEntries(memory.stages.map(stage => [stage.id, 3])),
        stories: ['memory', 'memory:bye'],
        last: { world: 'memory', stage: memory.stages.at(-1)!.id },
      });
      await page.getByRole('button', { name: '시작하기', exact: true }).click();
      await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
      await page.getByRole('button', { name: /^발견한 엽서/ }).click();
      await page.locator('.memory-map').scrollIntoViewIfNeeded();
      if (await page.locator('.memory-atlas').count()) {
        await expect(page.locator('.memory-atlas')).toHaveAttribute('data-art', 'ready');
      }
      await page.getByRole('button', { name: /^3-10 ·/ }).click();
      await page.locator('.memory-postcard-large').scrollIntoViewIfNeeded();
      await shot(page, prefix, 'memory-atlas', true);
    });

    for (const [id, title] of labs) test(`lab ${id}`, async ({ page }) => {
      await labList(page);
      await page.getByRole('button', { name: new RegExp(`^${title},`) }).click();
      const sheet = page.locator('.lab2-sheet');
      if (await sheet.count()) {
        await shot(page, prefix, `lab-${id}-intro`);
        await sheet.getByRole('button').last().click();
      }
      await page.evaluate(() => scrollTo(0, 0));
      await shot(page, prefix, `lab-${id}-select`);
      await page.locator('.lab2-stage-btn').first().click();
      await expect(page.locator(`main[data-lab-game="${id}"]`)).toBeVisible();
      await shot(page, prefix, `lab-${id}-play-1`);
      if (id === 'lights') {
        await page.locator('.lights-cell').nth(1).click();
        await page.waitForTimeout(1600);
        await shot(page, prefix, 'lab-lights-clear-1');
      }
      await page.getByRole('button', { name: '스테이지 고르기', exact: true }).first().click();
      await page.locator('.lab2-stage-btn').last().click();
      await shot(page, prefix, `lab-${id}-play-last`);
    });
  });
}

test.describe('normal motion samples', () => {
  test.use({ viewport: { width: 384, height: 832 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: 'no-preference', colorScheme: 'light' });
  test('title and story frames', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('rail-tiles:theme', 'light'));
    await page.goto('/');
    await shot(page, 's24plus-app--motion', 'title-t0');
    await page.waitForTimeout(900);
    await shot(page, 's24plus-app--motion', 'title-t1');
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await page.getByRole('button', { name: '놀러 가기', exact: true }).click();
    await shot(page, 's24plus-app--motion', 'train-arriving');
    await expect(page.locator('.story-bubble.shown')).toBeVisible();
    await shot(page, 's24plus-app--motion', 'train-arrived');
  });
});

// The first cloud puzzle is intentionally 1×1. Dense samples prevent confusing
// that tutorial composition with the scale and touch risks of later puzzles.
for (const vp of [...phones, PHONE_VIEWPORTS.find(v => v.label === 'fold5-cover-app')!]) for (const theme of themes) {
  test.describe(`dense ${vp.label} ${theme}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1, colorScheme: theme });
    test('dense boards and narrow cover', async ({ page }) => {
      const prefix = `${vp.label}--${theme}`;
      await page.addInitScript(t => localStorage.setItem('rail-tiles:theme', t), theme);
      if (vp.label === 'fold5-cover-app') {
        await page.goto('/');
        await shot(page, prefix, '00-title-new');
        await page.getByRole('button', { name: '시작하기', exact: true }).click();
        await shot(page, prefix, '01-map-new');
      }
      for (const world of ['bee', 'twins', 'memory', 'pieces', 'balance']) {
        const c = courses.find(c => c.world === world)!;
        await open(page, c, c.stages.length - 1);
        await shot(page, prefix, `${world}-play-dense`);
      }
      const cloud: Course = { ...courses.find(c => c.world === 'cloud')!, stages: [...data('../src/cloud/patterns.json'), ...data('../src/cloud/pictures.generated.json')] };
      await open(page, cloud, cloud.stages.length - 1);
      await shot(page, prefix, 'cloud-play-10x10');
      const zoom = page.getByRole('button', { name: '칸 크게 보기', exact: true });
      if (await zoom.count()) {
        await zoom.click();
        await shot(page, prefix, 'cloud-play-10x10-zoom');
      }
    });
  });
}
