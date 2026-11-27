import { test as base, expect, type Page } from '@playwright/test';
import { stages as starStages } from '../src/lab2/games/stars/stages';

/** The 실험실 shell: entrance, list, intro, clear card, feedback, ratings. */
const test = base.extend<{ runtimeErrors: void }>({
  runtimeErrors: [async ({ context }, use) => {
    const errors: string[] = [];
    context.on('page', (page) => {
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    });
    await use();
    expect(errors).toEqual([]);
  }, { auto: true }],
});

const noScroll = (page: Page) => page.evaluate(() => document.scrollingElement!.scrollHeight - innerHeight);

async function openLab(page: Page, query = '') {
  await page.goto(`/${query}`);
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  const entrance = page.getByRole('button', { name: /^실험실/ });
  await expect(entrance).toBeInViewport({ ratio: 1 });
  await entrance.click();
  await expect(page.getByRole('heading', { name: '🧪 실험실' })).toBeVisible();
}

test('route-map entrance fits every target phone without scrolling', async ({ page }) => {
  for (const [w, h] of [[384, 832], [344, 792], [369, 815], [690, 739], [829, 600], [360, 300]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    const entrance = page.getByRole('button', { name: /^실험실/ });
    await expect(entrance).toBeInViewport({ ratio: 1 });
    const box = (await entrance.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(await noScroll(page)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/lab2-route-${w}x${h}.png` });
  }
});

test('players never see the hidden example; the lab shows an empty note instead', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openLab(page);
  await expect(page.getByText('예시: 불 켜기')).toHaveCount(0);
  await page.getByRole('button', { name: '노선도로' }).click();
  await expect(page.locator('.route-station').first()).toBeVisible();
});

test('play the example: intro, clear card, stars, feedback, next, ratings', async ({ page }) => {
  await page.setViewportSize({ width: 384, height: 832 });
  await openLab(page, '?labdev=1');
  const card = page.getByRole('button', { name: /^예시: 불 켜기, 깬 판 0\/3/ });
  await page.screenshot({ path: 'test-results/lab2-list-384x832.png' });
  await card.click();
  // First visit: the rules sheet, once.
  await expect(page.getByRole('dialog', { name: /예시: 불 켜기/ })).toContainText('모든 칸을 켜면 성공');
  await page.getByRole('button', { name: '알겠어요' }).click();
  await page.getByRole('button', { name: /^1\. 세 칸씩/ }).click();
  const tiles = page.locator('.lab2x-tile');
  await expect(tiles).toHaveCount(9);
  await tiles.nth(0).click();
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(page.locator('.lab2-status')).toContainText('누른 횟수 0');
  for (let i = 0; i < 9; i++) await tiles.nth(i).click();
  const clear = page.getByRole('dialog', { name: '스테이지 완료' });
  await expect(clear.getByLabel('별 3개')).toBeVisible();
  for (const name of ['다시', '목록', '다음 →']) await expect(clear.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  await clear.getByRole('button', { name: '재밌어요' }).click();
  await clear.getByRole('button', { name: /한 줄/ }).click();
  await clear.getByLabel('한 줄 메모').fill('불이 예뻐요');
  await clear.getByRole('button', { name: '저장' }).click();
  await expect(clear.getByRole('button', { name: '재밌어요' })).toHaveAttribute('aria-pressed', 'true');
  expect(await noScroll(page)).toBeLessThanOrEqual(1);

  // Retry starts the same stage fresh; next goes on.
  await clear.getByRole('button', { name: '다시', exact: true }).click();
  await expect(page.locator('.lab2-status')).toContainText('남은 칸 9');
  for (let i = 0; i < 9; i++) await tiles.nth(i).click();
  await page.getByRole('button', { name: '다음 →' }).click();
  await expect(page.locator('.lab2x-tile')).toHaveCount(16);
  await page.getByRole('button', { name: '스테이지 고르기' }).click();
  await expect(page.getByRole('button', { name: /^1\. 세 칸씩, 별 3개/ })).toBeVisible();
  await page.getByRole('button', { name: '실험실로' }).click();
  await expect(page.getByRole('button', { name: /^예시: 불 켜기, 깬 판 1\/3/ })).toBeVisible();
  await page.getByRole('group', { name: '예시: 불 켜기 평가' }).getByRole('button', { name: '그냥 그래요' }).click();

  await page.getByRole('button', { name: /평가 모아 보기/ }).click();
  const text = await page.getByLabel('평가 글').inputValue();
  expect(text).toContain('■ 예시: 불 켜기 (_example) · 깬 판 1');
  expect(text).toContain('세 칸씩: 😄 재밌어요 "불이 예뻐요"');
  expect(text).toContain('게임 전체: 😐 그냥 그래요');
  // Official progress is untouched.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:progress') ?? '{"stars":{}}').stars)).toEqual({});
});

test('a long lab stage list opens at the next stage and starts it from a sticky button', async ({ page }) => {
  for (const [w, h] of [[384, 742], [344, 792], [690, 739], [829, 600]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.evaluate((ids) => {
      localStorage.setItem('rail-tiles:lab2:seen', JSON.stringify(['stars']));
      localStorage.setItem('rail-tiles:lab2:progress:stars', JSON.stringify({ stars: Object.fromEntries(ids.map((id) => [id, 2])) }));
    }, starStages.slice(0, 25).map((s) => s.id));
    await page.getByRole('button', { name: '시작하기', exact: true }).click();
    await page.getByRole('button', { name: /^실험실/ }).click();
    await page.getByRole('button', { name: /^한붓 별자리/ }).click();
    await expect(page.getByRole('button', { name: /^26\. / })).toBeInViewport({ ratio: 1 });
    const go = page.getByRole('button', { name: /^다음 판 바로 하기: 26\. / });
    await expect(go).toBeInViewport({ ratio: 1 });
    expect((await go.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await go.click();
    await expect(page.locator('.lab2-pill')).toHaveText('26/30');
  }
});
