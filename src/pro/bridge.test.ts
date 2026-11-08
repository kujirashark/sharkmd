import { describe, it, expect, vi } from 'vitest';
import { getProBridge } from '@sharkmd/pro/bridge';
import type { ProCapability } from '@sharkmd/pro/bridge';

const CAPABILITIES: ProCapability[] = [
  'wordTemplate',
  'cnTypesetting',
  'batchExport',
  'deliveryBundle',
];

describe('open-core 单接缝（FR-14 / TC-14b）', () => {
  it('开源构建下全部交付增强能力均不可用，且无升级引导', () => {
    const bridge = getProBridge();
    expect(bridge.isEnabled()).toBe(false);
    expect(bridge.upgradeHint()).toBeNull();
    for (const capability of CAPABILITIES) {
      expect(bridge.hasCapability(capability)).toBe(false);
    }
  });

  it('接缝是纯查询，不产生任何出网请求', () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    try {
      const bridge = getProBridge();
      bridge.isEnabled();
      bridge.hasCapability('wordTemplate');
      bridge.upgradeHint();
      expect(fetcher).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('接缝返回冻结的稳定实例，重复获取不产生新状态', () => {
    const first = getProBridge();
    const second = getProBridge();
    expect(second).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
  });
});
