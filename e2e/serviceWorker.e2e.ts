import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { renderServiceWorker } from '../scripts/serviceWorker';
import { CONCEPTS } from '../src/lab/catalog';

test('deployment waits for old tabs, preserves their lazy assets, then upgrades offline at a Pages subpath', async ({ browser }) => {
  // A previously deployed page that has not requested its lazy game module yet.
  const legacy = new Map([
    ['index.html', '<!doctype html><link rel="manifest" href="./manifest.webmanifest"><button onclick="import(\'./old-game.js\').then(m => m.open())">Old game</button>'],
    ['manifest.webmanifest', JSON.stringify({ start_url: './', scope: './', display: 'standalone', orientation: 'portrait' })],
    ['old-game.js', 'export function open() { document.body.textContent = "Old game ready"; }'],
    ['sw.js', renderServiceWorker(['index.html', 'old-game.js', 'manifest.webmanifest'], 'legacy-upgrade-test') + '\nself.addEventListener("install", () => self.skipWaiting());'],
  ]);
  const mime: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
  let deployed = false;
  let failCore = false;
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url!, 'http://localhost').pathname;
    if (!pathname.startsWith('/rail-tiles/')) { res.writeHead(404).end(); return; }
    const file = pathname.slice('/rail-tiles/'.length) || 'index.html';
    if (failCore && file.endsWith('.woff2')) { res.writeHead(503).end(); return; }
    try {
      const body = deployed ? await readFile(new URL(`../dist/${file}`, import.meta.url)) : legacy.get(file);
      if (body === undefined) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': mime[file.split('.').at(-1)!] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}/rail-tiles/`;
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  try {
    const oldPage = await context.newPage();
    await oldPage.goto(url);
    await oldPage.evaluate(async () => {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      localStorage.setItem('rail-tiles:progress', JSON.stringify({ schemaVersion: 2,
        stars: { 'last-run': 3, 't2-boss-1': 2, 't2-busy-crossing': 3 },
        look: { body: 'body-red' }, stories: ['train', 'train2'],
      }));
      localStorage.setItem('rail-tiles-lab-v1', JSON.stringify({ completed: { 'lab-v1-bee-1': true, 'lab-v1-twins-2': true } }));
    });
    await oldPage.reload();
    const otherTab = await context.newPage();
    await otherTab.goto(url);
    deployed = true;
    // A partial deployment must not replace a working installation or remove its lazy chunks.
    failCore = true;
    await oldPage.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      const failed = new Promise<void>(resolve => registration.addEventListener('updatefound', () => {
        const installing = registration.installing!;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'redundant') resolve();
        });
      }, { once: true }));
      await registration.update();
      await failed;
    });
    expect(await oldPage.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(false);
    await context.setOffline(true);
    await oldPage.reload();
    await oldPage.getByRole('button', { name: 'Old game' }).click();
    await expect(oldPage.locator('body')).toHaveText('Old game ready');
    await context.setOffline(false);
    failCore = false;
    const workerStarted = context.waitForEvent('serviceworker');
    await oldPage.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
    const newWorker = await workerStarted;
    await expect.poll(() => oldPage.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())!.waiting)).toBe(true);
    await oldPage.close();
    await context.setOffline(true);
    await otherTab.reload();
    expect(await otherTab.evaluate(async () => (await (await fetch('./manifest.webmanifest')).json()).orientation)).toBe('portrait');
    await otherTab.getByRole('button', { name: 'Old game' }).click();
    await expect(otherTab.locator('body')).toHaveText('Old game ready');
    await otherTab.close();
    await expect.poll(() => newWorker.evaluate(async () => !(await caches.keys()).includes('rail-tiles-legacy-upgrade-test'))).toBe(true);

    // The new version was fully cached before activation, so even its first launch works offline.
    const next = await context.newPage();
    await next.goto(url);
    // SW activation exposes the new manifest even offline. Android's separate
    // WebAPK update scheduling still requires a real-device verification.
    expect(await next.locator('link[rel="manifest"]').evaluate(el => (el as HTMLLinkElement).href)).toBe(`${url}manifest.webmanifest`);
    expect(await next.evaluate(async () => (await (await fetch('./manifest.webmanifest')).json()).orientation)).toBe('any');
    await expect(next.locator('.lab-entry')).toHaveCount(0);
    await next.getByRole('button', { name: '시작하기', exact: true }).click();
    for (const title of ['거울 토끼의 숲', '꿀벌의 한붓 꽃길']) {
      await expect(next.getByRole('button', { name: new RegExp(`^${title}, 별 1/${CONCEPTS.find(c => c.title === title)!.chapters.length * 30}`) })).toBeVisible();
    }
    for (const title of ['기차 차고지', '우주 정거장']) {
      await expect(next.getByRole('button', { name: new RegExp(`^${title}, 별`) })).toBeVisible();
    }
    const saved = await next.evaluate(() => JSON.parse(localStorage.getItem('rail-tiles:progress')!));
    expect(saved.stars).toEqual({ 'last-run': 3, 't2-boss-1': 2, 't2-busy-crossing': 3 });
    expect(saved.look).toEqual({ body: 'body-red' });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('art is optional and recently used illustrations survive offline', async ({ page, context }) => {
  const manifest = JSON.parse(await readFile(new URL('../public/art/v1/manifest.json', import.meta.url), 'utf8')) as {
    src1x: string; src2x: string; byteSize: { '1x': number; '2x': number };
  }[];
  const files = manifest.flatMap(entry => [
    { path: entry.src1x, size: entry.byteSize['1x'] },
    { path: entry.src2x, size: entry.byteSize['2x'] },
  ]);
  const [first, second, ...remaining] = files;
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const core = await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith('rail-tiles-'))!;
    return (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname);
  });
  expect(core.some(path => path.includes('/assets/lab2-'))).toBe(true);
  expect(core.some(path => path.endsWith('.woff2'))).toBe(true);
  expect(core.some(path => path.includes('/art/'))).toBe(false);

  const download = (path: string) => page.evaluate(async p => {
    const response = await fetch('./' + p);
    await response.arrayBuffer();
    return response.ok;
  }, path);
  const stored = () => page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith('rail-art-'))!;
    return (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname.slice(1));
  });
  expect(await download(first.path)).toBe(true);
  expect(await download(second.path)).toBe(true);
  await expect.poll(stored).toContain(second.path);

  // Fill from the same manifest the worker uses, touching the first file after each small batch.
  // The older second file must get evicted while the first one is still used.
  for (let i = 0; i < remaining.length; i += 8) {
    const batch = remaining.slice(i, i + 8);
    await page.evaluate(async paths => {
      await Promise.all(paths.map(async path => (await fetch('./' + path)).arrayBuffer()));
    }, batch.map(entry => entry.path));
    await expect.poll(stored).toContain(batch.at(-1)!.path);
    expect(await download(first.path)).toBe(true);
  }
  await expect.poll(stored).not.toContain(second.path);
  expect(await stored()).toContain(first.path);
  const sizeByPath = new Map(files.map(entry => [entry.path, entry.size]));
  expect((await stored()).reduce((total, path) => total + (sizeByPath.get(path) ?? 0), 0)).toBeLessThanOrEqual(12 * 1024 * 1024);
  expect(await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith('rail-art-'))!;
    const index = await (await caches.open(name)).match('./.rail-art-index');
    return index ? (await index.json()).length : 0;
  })).toBeGreaterThan(0);

  await context.setOffline(true);
  const protocol = await context.newCDPSession(page);
  await protocol.send('ServiceWorker.enable');
  await protocol.send('ServiceWorker.stopAllWorkers');
  await protocol.detach();
  expect(await download(first.path)).toBe(true);
  await expect(download(second.path)).rejects.toThrow();
  await page.reload();
  await page.getByRole('button', { name: '시작하기', exact: true }).click();
  await page.getByRole('button', { name: '실험실: 새 게임 해 보기' }).click();
  await page.getByRole('button', { name: /정원.*깬 판|등불.*깬 판/ }).first().click();
  const intro = page.getByRole('dialog');
  if (await intro.isVisible()) await intro.getByRole('button').last().click();
  await page.getByRole('button', { name: /^다음 판 바로 하기/ }).click();
  await expect(page.locator('.lab2-board')).toBeVisible();
});
