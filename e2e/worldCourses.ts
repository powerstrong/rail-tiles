/** Shared by the phone layout checks: every official world, how to open a stage and how to clear it. */
import { createEditor, placeRail, rotateRail } from '../src/engine/editor';
import { GONE } from '../src/depot/model';
import { shape, type PiecesStage } from '../src/pieces/model';
import { expect, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { STAGES } from '../src/stages/stages';
import { S2_STAGES } from '../src/stages/season2';
import { ICE_STAGES } from '../src/penguin/stages';
import { DEPOT_STAGES } from '../src/depot/stages';
import { SPACE_STAGES } from '../src/space/stages';
import { MACHINE_STAGES } from '../src/machine/stages';
import { CLOCK_STAGES } from '../src/clock/stages';
import { VOLCANO_STAGES } from '../src/volcano/stages';
import { MEMORY_STAGES } from '../src/memory/stages';
import type { FlowStage } from '../src/flow/model';
import type { Stage } from '../src/lab/model';

export const data = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
export const labStages: Stage[] = [
  ...data('../src/lab/stages.generated.json'), ...data('../src/lab/bee50/stages.generated.json'),
];
export const FLOW_STAGES: FlowStage[] = data('../src/flow/stages.generated.json');

export type Course = { world: string; stages: { id: string }[]; board: string; tools: string };
export const courses: Course[] = [
  { world: 'train', stages: STAGES, board: 'svg.board', tools: '.dock' },
  { world: 'ice', stages: ICE_STAGES, board: 'svg.board', tools: '.dock' },
  { world: 'bee', stages: labStages.filter(s => s.kind === 'bee'), board: '.lb-bee-frame', tools: '' },
  { world: 'flow', stages: FLOW_STAGES, board: '.flow-cloth', tools: '' },
  { world: 'memory', stages: MEMORY_STAGES, board: '.memory-board', tools: '' },
  { world: 'twins', stages: labStages.filter(s => s.kind === 'twins'), board: '.lb-forest-pair', tools: '.lb-dpad' },
  { world: 'train2', stages: S2_STAGES, board: 'svg.board', tools: '.dock' },
  { world: 'depot', stages: DEPOT_STAGES, board: 'svg.board', tools: '' },
  { world: 'space', stages: SPACE_STAGES, board: 'svg.board', tools: '.dock' },
  { world: 'machine', stages: MACHINE_STAGES, board: 'svg.board', tools: '' },
  { world: 'clock', stages: CLOCK_STAGES, board: 'svg.board', tools: '.dock' },
  { world: 'volcano', stages: VOLCANO_STAGES, board: 'svg.board', tools: '.erupt-row' },
  { world: 'pieces', stages: data('../src/pieces/stages.generated.json'), board: '.pieces-canvas', tools: '.pieces-tray, .pieces-transform' },
  { world: 'coral', stages: data('../src/coral/stages.generated.json'), board: '.coral-ocean', tools: '.coral-palette' },
  { world: 'balance', stages: data('../src/balance/stages.generated.json'), board: '.balance-scales', tools: '' },
  { world: 'cloud', stages: data('../src/cloud/patterns.json'), board: '.cloud-board', tools: '.cloud-toolbar' },
];

export async function inViewport(locator: Locator, page: Page) {
  await expect(locator).toBeVisible();
  const viewport = page.viewportSize()!;
  // Intro/story cards can still be entering after they become visible.
  await expect.poll(async () => {
    const box = await locator.boundingBox();
    return !!box && box.x >= 0 && box.y >= 0
      && box.x + box.width <= viewport.width + 1
      && box.y + box.height <= viewport.height + 1;
  }, { message: `${locator} should fit inside ${viewport.width}×${viewport.height}` }).toBe(true);
}
export async function noHorizontalScroll(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

}
export async function open(page: Page, course: Course, index = 0) {
  await page.goto('/');
  await page.evaluate(({ world, ids, index }) => localStorage.setItem('rail-tiles:progress', JSON.stringify({
    schemaVersion: 2,
    stars: Object.fromEntries(ids.slice(0, index).map(id => [id, 1])),
    stories: [world], last: { world, stage: ids[index] },
  })), { world: course.world, ids: course.stages.map(s => s.id), index });
  await page.reload();
  await page.getByRole('button', { name: /이어하기|다음 퍼즐/ }).click();
  const intro = page.locator('.intro-overlay');
  if (await intro.count()) {
    await inViewport(intro.getByRole('button').last(), page);
    await intro.getByRole('button').last().click();
  }
  await expect(page.locator(course.board)).toBeVisible();
}
/** Replay the stage's solution through the public controls; returns the clear card. */
export async function finish(page: Page, course: Course, index: number) {
  const point = async (x: number, y: number) => page.locator('svg.board').evaluate((svg, [x, y]) => {
    const p = (svg as SVGSVGElement).createSVGPoint(); p.x = x * 100; p.y = y * 100;
    const screen = p.matrixTransform((svg as SVGSVGElement).getScreenCTM()!);
    return { x: screen.x, y: screen.y };
  }, [x, y]);
  const tapCell = async (x: number, y: number) => { const p = await point(x, y); await page.mouse.click(p.x, p.y); };
  switch (course.world) {
    case 'train': case 'train2': {
      const stage = (course.world === 'train' ? STAGES : S2_STAGES)[index];
      let editor = createEditor();
      for (const p of stage.solution) {
        await page.getByRole('radio', { name: new RegExp({ straight: '직선', curve: '곡선', cross: '교차' }[p.rail.kind]) }).click();
        await tapCell(p.x + .5, p.y + .5);
        editor = placeRail(stage, editor, p.x, p.y, p.rail.kind);
        while (editor.placed[`${p.x},${p.y}`].rot !== p.rail.rot) {
          await tapCell(p.x + .5, p.y + .5); editor = rotateRail(editor, p.x, p.y);
        }
      }
      await page.getByRole('button', { name: '출발', exact: true }).click();
      break;
    }
    case 'ice': {
      const stage = ICE_STAGES[index];
      for (const push of stage.solution) {
        if (stage.penguins.length > 1) await page.getByRole('radio', { name: `펭귄 ${push.penguin + 1}`, exact: true }).click();
        await page.locator(`.dpad-${push.dir}`).click();
      }
      break;
    }
    case 'space':
      for (const [i, dir] of SPACE_STAGES[index].solution.entries()) {
        await page.locator(`.dpad-${dir}`).click();
        await expect(page.locator('.board-first-status')).toContainText(`중력 ${i + 1}번`);
      }
      break;
    case 'clock': for (const action of CLOCK_STAGES[index].solution) await page.locator(action === 4 ? '.clock-rest' : `.dpad-${action}`).click(); break;
    case 'machine': for (const device of MACHINE_STAGES[index].solution) await page.getByRole('button', { name: `거울 ${device + 1} 돌리기`, exact: true }).click(); break;
    case 'volcano': {
      const stage = VOLCANO_STAGES[index];
      for (const cell of stage.solution) await tapCell(cell % stage.width + .5, Math.floor(cell / stage.width) + .5);
      if (!stage.race) await page.locator('.erupt-btn').click();
      break;
    }
    case 'depot': {
      const stage = DEPOT_STAGES[index], state = [...stage.start];
      for (const [i, move] of stage.solution.entries()) {
        const v = stage.vehicles[move.vehicle], from = state[move.vehicle];
        const to = move.to === GONE ? (v.exit === 1 || v.exit === 2 ? (v.horizontal ? stage.width : stage.height) - v.len + 1 : -1) : move.to;
        const a = await point(v.horizontal ? from + v.len / 2 : v.line + .5, v.horizontal ? v.line + .5 : from + v.len / 2);
        const b = await point(v.horizontal ? to + v.len / 2 : v.line + .5, v.horizontal ? v.line + .5 : to + v.len / 2);
        await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
        state[move.vehicle] = move.to;
        if (i < stage.solution.length - 1) await expect(page.getByRole('button', { name: '힌트 보기', exact: true })).toBeEnabled();
      }
      break;
    }
    case 'bee': case 'twins': {
      const stage = labStages.filter(s => s.kind === course.world)[index];
      for (const action of stage.solution) await page.locator(stage.kind === 'bee' ? `[data-bee-cell="${action}"]` : `.lb-direction-${action}`).click();
      break;
    }
    case 'flow': for (const path of FLOW_STAGES[index].solution) for (const cell of path) await page.locator(`.flow-grid [data-cell="${cell}"]`).click(); break;
    case 'pieces': {
      const stage: PiecesStage = data('../src/pieces/stages.generated.json')[index];
      for (const [i, pose] of stage.solution.entries()) {
        await page.locator('.pieces-piece').nth(i).click();
        if (pose.flip) await page.getByRole('button', { name: '↔ 뒤집기', exact: true }).click();
        for (let turn = 0; turn < pose.turn; turn++) await page.getByRole('button', { name: '↻ 돌리기', exact: true }).click();
        const anchor = shape(stage.pieces[i], pose.turn, pose.flip)[0];
        await page.locator(`.pieces-cell[data-cell="${pose.x + anchor[0]},${pose.y + anchor[1]}"]`).click();
      }
      break;
    }
    case 'balance': for (const group of data('../src/balance/stages.generated.json')[index].solution) await page.locator(`.balance-candy[data-group="${group}"]`).first().click(); break;
    case 'coral': for (const color of data('../src/coral/stages.generated.json')[index].solution) await page.locator(`.coral-color[data-color="${color}"]`).click(); break;
    case 'cloud': {
      let tool = 1;
      for (const step of data('../src/cloud/proofs.generated.json').stages[index].solution) {
        if (step.value !== tool) { await page.getByRole('button', { name: step.value === 1 ? '✚ 수놓기' : '× 빈칸', exact: true }).click(); tool = step.value; }
        await page.locator(`.cloud-cell[data-cell="${step.cell}"]`).click();
      }
      break;
    }
    case 'memory': {
      await page.getByRole('checkbox', { name: '다음 카드를 누를 때 덮기', exact: true }).check();
      await page.locator('.board-first').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      const cards = page.locator('.memory-card'), faces: string[] = [];
      for (const card of await cards.all()) {
        if ((await card.getAttribute('aria-label'))!.includes('뒷면')) await card.click();
        faces.push((await card.getAttribute('aria-label'))!.split(', ')[1]);
      }
      while (await page.locator('.memory-card:not(.is-matched)').count()) {
        const states = await cards.evaluateAll(nodes => nodes.map(el => ({ up: el.classList.contains('is-up'), matched: el.classList.contains('is-matched') })));
        const up = states.findIndex(s => s.up && !s.matched);
        const a = up < 0 ? states.findIndex(s => !s.matched) : up;
        const b = faces.findIndex((face, i) => i !== a && face === faces[a]);
        if (up < 0) await cards.nth(a).click();
        await cards.nth(b).click();
      }
      break;
    }
  }
  const result = page.getByRole('region', { name: '스테이지 완료', exact: true });
  await expect(result).toBeVisible({ timeout: 60_000 });
  return result;
}
