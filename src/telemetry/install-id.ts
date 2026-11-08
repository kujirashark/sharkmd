/** 匿名安装 ID：随机、可重置、不与账号 / 设备指纹 / 文档路径关联（PRD FR-10）。 */

export interface InstallIdStore {
  readInstallId(): string | null;
  writeInstallId(id: string): void;
}

export type RandomSource = (length: number) => Uint8Array;

export const INSTALL_ID_BYTES = 16;
const INSTALL_ID_PATTERN = /^[0-9a-f]{32}$/;

export function defaultRandomSource(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    webCrypto.getRandomValues(bytes);
    return bytes;
  }
  // 匿名 ID 只要求唯一、不用于身份认证；极端降级环境退回伪随机。
  for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return bytes;
}

export function generateInstallId(random: RandomSource = defaultRandomSource): string {
  return Array.from(random(INSTALL_ID_BYTES), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** 读取已有 ID；缺失或格式损坏时重新生成并落盘。 */
export function getOrCreateInstallId(
  store: InstallIdStore,
  random: RandomSource = defaultRandomSource,
): string {
  const existing = store.readInstallId();
  if (existing && INSTALL_ID_PATTERN.test(existing)) return existing;
  const id = generateInstallId(random);
  store.writeInstallId(id);
  return id;
}

/** 用户主动重置：生成全新 ID，旧 ID 随即失效（口径见评审 TR-04）。 */
export function resetInstallId(
  store: InstallIdStore,
  random: RandomSource = defaultRandomSource,
): string {
  const id = generateInstallId(random);
  store.writeInstallId(id);
  return id;
}
