/**
 * Screenshots for review: `node scripts/lab2-lights-shots.ts <baseURL> <outDir>` (needs a preview server).
 * Stage 1, stage 8 (chapter 2) and stage 15 on every target phone, plus stage 15 solved.
 */
import { chromium } from '@playwright/test';

const [base = 'http://127.0.0.1:5460', out = '/data/projects/rt_wt/shots/lab-lights'] = process.argv.slice(2);
const BASE: [string, number, number][] = [
  ['s24', 384, 832], ['fold5c', 344, 882], ['fold5m', 690, 829], ['fold5l', 829, 690],
  ['fold6c', 369, 905], ['fold6m', 707, 823], ['fold6l', 823, 707],
];
const VIEWS = [...BASE.flatMap(([n, w, h]) => [[n, w, h], [`${n}-br`, w, h - 90]] as [string, number, number][]), ['flip', 360, 300] as [string, number, number]];

const browser = await chromium.launch();
for (const [name, width, height] of VIEWS) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  for (const n of [1, 8, 15]) {
    await page.goto(base + '/');
    await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['lights'])));
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await page.getByRole('button', { name: /^실험실/ }).click();
    await page.getByRole('button', { name: /^반딧불 정원 끄기/ }).click();
    await page.getByRole('button', { name: new RegExp(`^${n}\\. `) }).click();
    await page.locator('.lights-cell').first().waitFor();
    if (n === 8) {
      await page.getByRole('button', { name: '힌트' }).click();
    }
    await page.screenshot({ path: `${out}/${name}-${width}x${height}-s${n}.png` });
    if (n === 15) {
      for (let k = 0; k < 20 && (await page.locator('.lights-cell.on').count()) > 0; k++) {
        await page.getByRole('button', { name: '힌트' }).click();
        await page.locator('.lights-cell.hint').click();
      }
      await page.getByRole('dialog', { name: '스테이지 완료' }).waitFor();
      await page.screenshot({ path: `${out}/${name}-${width}x${height}-s15-clear.png` });
    }
  }
  await page.close();
}
// One frame of the clear animation with motion on.
const page = await browser.newPage({ viewport: { width: 384, height: 832 } });
await page.goto(base + '/');
await page.evaluate(() => localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['lights'])));
await page.getByRole('button', { name: '시작하기', exact: true }).click();
await page.getByRole('button', { name: /^실험실/ }).click();
await page.getByRole('button', { name: /^반딧불 정원 끄기/ }).click();
await page.screenshot({ path: `${out}/s24-stage-list.png` });
await page.getByRole('button', { name: /^1\. / }).click();
await page.locator('.lights-cell').nth(1).click();
await page.waitForTimeout(450);
await page.screenshot({ path: `${out}/s24-s1-clear-anim.png` });
await browser.close();
