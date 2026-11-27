import base from '../../playwright.config';
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
export default defineConfig({
  ...base, testDir: '.', testMatch: '**/*.shot.ts', workers: 6, reporter: 'line',
  webServer: { ...(base.webServer as object), cwd: root } as typeof base.webServer,
});
