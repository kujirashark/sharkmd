import { NOOP_PRO_BRIDGE } from './noop';
import type { ProBridge } from './contract';

/**
 * 开源树中唯一允许被业务代码引用的 Pro 接缝。
 *
 * - 开源构建：本文件（返回 no-op）。
 * - Pro 构建：Vite alias 将 `@sharkmd/pro/bridge` 指向私有仓库的 bridge.ts，
 *   私有实现同样导出 getProBridge(): ProBridge（见 docs/open-core-isolation.md）。
 *
 * 禁止在此文件里引入任何私有路径或实现细节。
 */
export function getProBridge(): ProBridge {
  return NOOP_PRO_BRIDGE;
}

export type { ProBridge, ProCapability } from './contract';
