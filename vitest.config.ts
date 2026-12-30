import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      // 开源仓库的测试只验证开源侧 no-op 接缝；私有仓库自带 vitest 配置。
      '@sharkmd/pro/bridge': path.resolve(__dirname, 'src/pro/bridge.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-utils/setup.ts'],
    passWithNoTests: true,
    // E2E tests live alongside unit tests but run under Playwright, not Vitest.
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcovonly'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-utils/**', 'src/main.tsx'],
      thresholds: {
        'src/editor/bridge/**': { lines: 85, functions: 85, branches: 80 },
        'src/editor/extensions/**': { lines: 80, functions: 80, branches: 75 },
        'src/**': { lines: 70, functions: 70, branches: 65 },
      },
    },
  },
});
