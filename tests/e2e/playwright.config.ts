import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const server = new URL('http://127.0.0.1:1431');

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: server.origin,
    locale: 'zh-CN',
    channel:
      process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
    // 编辑流程从已选择「仅本地使用」的状态开始，首启用例单独使用空存储。
    storageState: {
      cookies: [],
      origins: [
        {
          origin: server.origin,
          localStorage: [{ name: 'sharkmd.telemetry.consent', value: JSON.stringify('opted_out') }],
        },
      ],
    },
  },
  webServer: {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    command: `node node_modules/vite/bin/vite.js --host ${server.hostname} --port ${server.port}`,
    url: server.origin,
    timeout: 120_000,
  },
});
