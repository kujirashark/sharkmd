/**
 * open-core 单接缝契约（MIT，开源侧）。
 *
 * 这里只定义「开源代码如何询问 Pro 能力」的类型，不含任何实现、渠道信息或凭证。
 * 私有实现必须满足同一契约，且只能在构建期注入，见 docs/open-core-isolation.md。
 * 对应 PRD v1.1 FR-14 / 评审 EN-01。
 */

/** 交付增强能力枚举；新增能力必须先在此登记，再在私有仓库实现。 */
export type ProCapability =
  | 'wordTemplate'
  | 'cnTypesetting'
  | 'batchExport'
  | 'deliveryBundle';

export interface ProBridge {
  /** 是否为 Pro 构建。开源构建恒为 false；禁止以联网校验作为判据（NFR-11）。 */
  isEnabled(): boolean;
  /** 查询某项交付增强能力是否可用；开源构建恒为 false。 */
  hasCapability(capability: ProCapability): boolean;
  /** 升级引导文案；开源构建返回 null，表示不展示任何购买入口。 */
  upgradeHint(): string | null;
}
