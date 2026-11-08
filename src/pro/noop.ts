import type { ProBridge } from './contract';

/**
 * 开源构建的默认实现：所有交付增强能力均不可用，且不产生任何出网或文件访问。
 * 这保证「Pro 代码不进开源构建产物」是结构性的，而不是靠提交时记得排除。
 */
export const NOOP_PRO_BRIDGE: ProBridge = Object.freeze({
  isEnabled: () => false,
  hasCapability: () => false,
  upgradeHint: () => null,
});
