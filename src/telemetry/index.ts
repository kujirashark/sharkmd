import {
  getOrCreateInstallId,
  resetInstallId as rotateInstallId,
  type RandomSource,
} from './install-id';
import {
  DEFAULT_MAX_QUEUE,
  createMemoryStorage,
  type ConsentState,
  type TelemetryStorage,
} from './storage';
import {
  isTelemetryEventName,
  sanitizeFields,
  type TelemetryEnvelope,
  type TelemetryEvent,
} from './types';

export interface TelemetryTransport {
  /** 返回 true 表示服务端已接收，客户端才会清空本地队列。 */
  send(envelope: TelemetryEnvelope): Promise<boolean>;
}

export interface TelemetryOptions {
  storage?: TelemetryStorage;
  platform: string;
  version: string;
  /**
   * 上报端点，必须为 https。未配置时（DEP-04 埋点接收端未就绪）只做本地排队，
   * 绝不产生任何出网请求；配置后才允许 flush。
   */
  endpoint?: string;
  transport?: TelemetryTransport;
  maxQueue?: number;
  random?: RandomSource;
  now?: () => number;
}

export function isHttpsEndpoint(endpoint: string): boolean {
  try {
    return new URL(endpoint).protocol === 'https:';
  } catch {
    return false;
  }
}

export function createFetchTransport(
  endpoint: string,
  fetcher?: typeof globalThis.fetch,
): TelemetryTransport {
  return {
    async send(envelope) {
      const doFetch = fetcher ?? globalThis.fetch?.bind(globalThis);
      if (typeof doFetch !== 'function') return false;
      try {
        const response = await doFetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(envelope),
          keepalive: true,
        });
        return response.ok;
      } catch {
        return false;
      }
    },
  };
}

/**
 * 匿名埋点客户端。不变量：
 * 1. consent 非 opted_in 时，不采集、不排队、不出网（FR-10 / EX-12 硬底线）。
 * 2. 事件体只保留白名单字段，禁用键与超长字符串一律裁剪（NFR-06）。
 * 3. 端点缺失、非 https、发送失败时队列保留，离线可重试（FR-10）。
 */
export class TelemetryClient {
  private readonly storage: TelemetryStorage;
  private readonly options: TelemetryOptions;
  private installId: string;

  constructor(options: TelemetryOptions) {
    this.options = options;
    this.storage = options.storage ?? createMemoryStorage();
    this.installId = getOrCreateInstallId(this.storage, options.random);
  }

  get consent(): ConsentState {
    return this.storage.readConsent();
  }

  get anonymousInstallId(): string {
    return this.installId;
  }

  /** 首次启动明示后由用户选择；关闭时清空待发队列，且不上报关闭事件（PRD EV-08）。 */
  setConsent(state: 'opted_in' | 'opted_out'): void {
    this.storage.writeConsent(state);
    if (state === 'opted_out') this.storage.writeQueue([]);
  }

  /**
   * 用户主动重置匿名 ID；旧 ID 立即失效（口径见评审 TR-04）。
   * 重置后仅记录一条 `install_id_reset` 计数事件：字段为空、信封不带旧 ID，
   * 看板按周期内事件数做聚合扣减，不做个体关联。用户关闭埋点时不上报。
   */
  resetInstallId(): string {
    this.installId = rotateInstallId(this.storage, this.options.random);
    this.track('install_id_reset');
    return this.installId;
  }

  /** 不入队未知事件名，避免后续客户端埋点误带订单 / 授权信息（评审 TR-04）。 */
  track(name: string, raw?: unknown): void {
    if (this.consent !== 'opted_in') return;
    if (!isTelemetryEventName(name)) return;

    const source: Record<string, unknown> =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? { ...(raw as Record<string, unknown>) }
        : {};
    if (name === 'app_installed' || name === 'app_active') {
      source.installId ??= this.installId;
    }
    if (name === 'app_installed') {
      source.platform ??= this.options.platform;
      source.version ??= this.options.version;
    }

    const event: TelemetryEvent = {
      name,
      at: this.options.now?.() ?? Date.now(),
      fields: sanitizeFields(name, source),
    };
    const max = Math.max(1, this.options.maxQueue ?? DEFAULT_MAX_QUEUE);
    this.storage.writeQueue([...this.storage.readQueue(), event].slice(-max));
  }

  /** 返回是否成功送达；未同意 / 无端点 / 非 https / 发送失败均不出网。 */
  async flush(): Promise<boolean> {
    if (this.consent !== 'opted_in') return false;
    const queued = this.storage.readQueue();
    if (queued.length === 0) return true;

    const endpoint = this.options.endpoint;
    if (!endpoint || !isHttpsEndpoint(endpoint)) return false;

    const transport = this.options.transport ?? createFetchTransport(endpoint);
    const envelope: TelemetryEnvelope = {
      installId: this.installId,
      platform: this.options.platform,
      version: this.options.version,
      events: queued,
    };

    let sent = false;
    try {
      sent = await transport.send(envelope);
    } catch {
      sent = false;
    }
    if (sent) this.storage.writeQueue([]);
    return sent;
  }
}

export { createMemoryStorage, createLocalStorageStorage } from './storage';
export type { ConsentState, TelemetryStorage } from './storage';
export type { TelemetryEnvelope, TelemetryEvent, TelemetryEventName } from './types';
