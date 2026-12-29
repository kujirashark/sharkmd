import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';

const DEMO_FILE = process.env.SHARKMD_DEMO_FILE || '';

// 构建期注入应用版本（来源 package.json，与 tauri.conf.json 同源），
// 供「帮助 → 关于 sharkmd」显示与追溯。
const APP_VERSION = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'),
).version as string;

/**
 * open-core 单接缝（评审 EN-01 / docs/open-core-isolation.md）：
 * 开源构建固定解析到 src/pro/bridge.ts（no-op）；只有私有 Pro runner 才允许通过
 * SHARKMD_PRO_ENTRY 注入私有实现，且注入路径不得落在开源 src/ 内。
 */
const OSS_PRO_BRIDGE = path.resolve(__dirname, 'src/pro/bridge.ts');
const proEntryEnv = process.env.SHARKMD_PRO_ENTRY;
let proBridgeEntry = OSS_PRO_BRIDGE;
let proInjected = false;

if (proEntryEnv) {
  const resolved = path.resolve(proEntryEnv);
  const srcRoot = path.resolve(__dirname, 'src') + path.sep;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    throw new Error(`[open-core] SHARKMD_PRO_ENTRY 指向的文件不存在：${resolved}`);
  }
  if (resolved.startsWith(srcRoot)) {
    throw new Error('[open-core] Pro 实现禁止放在开源 src/ 内，必须使用独立私有仓库');
  }
  proBridgeEntry = resolved;
  proInjected = true;
}

/** 构建清单：让产物自己声明「是否为 Pro 注入」，供 verify-open-core.mjs 校验。 */
const openCoreManifest: Plugin = {
  name: 'sharkmd-open-core-manifest',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'open-core-manifest.json',
      source:
        JSON.stringify(
          {
            edition: proInjected ? 'pro' : 'oss',
            proInjected,
            bridge: proInjected ? 'external' : 'src/pro/bridge.ts',
            policy: 'docs/open-core-isolation.md',
          },
          null,
          2,
        ) + '\n',
    });
  },
};

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
  },
  plugins: [
    react(),
    openCoreManifest,
    {
      name: 'sharkmd-demo-loader',
      transformIndexHtml() {
        if (!DEMO_FILE) return [];
        const safe = JSON.stringify(DEMO_FILE);
        return [{
          tag: 'script',
          injectTo: 'head',
          children: `window.__SHARKMD_DEMO__ = ${safe};`,
        }];
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@sharkmd/pro/bridge': proBridgeEntry,
    },
  },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    // Windows: cargo build 写 .exe 时 Vite watch 会 EBUSY；忽略 src-tauri 整棵
    watch: {
      ignored: [
        '**/src-tauri/**',
        '**/target/**',
        '**/dist/**',
        '**/node_modules/**',
      ],
    },
  },
  // emptyOutDir=false：本机开发环境的批量删除守卫会拦截 vite 的 rmSync；
  // 清空 dist 由构建流程外部完成（tauri build 前 / CI 不受影响）
  build: { target: 'es2022', sourcemap: true, emptyOutDir: false },
});
