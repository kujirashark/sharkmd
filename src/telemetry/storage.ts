import type { InstallIdStore } from './install-id';
import { isTelemetryEvent, type TelemetryEvent } from './types';

export type ConsentState = 'unknown' | 'opted_in' | 'opted_out';

export interface TelemetryStorage extends InstallIdStore {
  readConsent(): ConsentState;
  writeConsent(state: ConsentState): void;
  readQueue(): TelemetryEvent[];
  writeQueue(events: readonly TelemetryEvent[]): void;
}

export const DEFAULT_MAX_QUEUE = 200;
const KEY_PREFIX = 'sharkmd.telemetry.';
const CONSENT_VALUES: readonly ConsentState[] = ['unknown', 'opted_in', 'opted_out'];

type MinimalStorage = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>;

/** 单测与无 WebView 环境使用；进程内有效。 */
export function createMemoryStorage(): TelemetryStorage {
  let id: string | null = null;
  let consent: ConsentState = 'unknown';
  let queue: TelemetryEvent[] = [];
  return {
    readInstallId: () => id,
    writeInstallId: (value) => {
      id = value;
    },
    readConsent: () => consent,
    writeConsent: (value) => {
      consent = value;
    },
    readQueue: () => queue.slice(),
    writeQueue: (events) => {
      queue = events.slice();
    },
  };
}

function readJson(backing: MinimalStorage, key: string): unknown {
  try {
    const raw = backing.getItem(KEY_PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function writeJson(backing: MinimalStorage, key: string, value: unknown): boolean {
  try {
    backing.setItem(KEY_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** 配额用尽时仍可能允许删除，避免下次启动沿用已撤回的授权或旧队列。 */
function removeStored(backing: MinimalStorage, key: string): void {
  try {
    backing.removeItem?.(KEY_PREFIX + key);
  } catch {
    // 存储完全只读时，本次运行仍以用户的新选择为准。
  }
}

/**
 * WebView2 生产实现。v0.5 暂用 localStorage 持久化；
 * v1.0 前迁到既有 Rust settings.json（PRD 13.4 存量迁移要求字段带默认值）。
 */
export function createLocalStorageStorage(backing?: MinimalStorage): TelemetryStorage {
  let resolved: MinimalStorage | null = backing ?? null;
  if (!resolved) {
    try {
      resolved = globalThis.localStorage ?? null;
    } catch {
      resolved = null;
    }
  }
  if (!resolved) return createMemoryStorage();
  const store: MinimalStorage = resolved;
  // 仅在写入失败时保留内存副本；写入恢复后继续读取其他窗口的变更。
  let pendingConsent: ConsentState | undefined;
  let pendingQueue: TelemetryEvent[] | undefined;

  return {
    readInstallId: () => {
      const value = readJson(store, 'installId');
      return typeof value === 'string' ? value : null;
    },
    writeInstallId: (value) => writeJson(store, 'installId', value),
    readConsent: () => {
      if (pendingConsent !== undefined) return pendingConsent;
      const value = readJson(store, 'consent');
      return typeof value === 'string' && (CONSENT_VALUES as readonly string[]).includes(value)
        ? (value as ConsentState)
        : 'unknown';
    },
    writeConsent: (value) => {
      pendingConsent = writeJson(store, 'consent', value) ? undefined : value;
      if (pendingConsent === 'opted_out') removeStored(store, 'consent');
    },
    readQueue: () => {
      if (pendingQueue) return pendingQueue.slice();
      const value = readJson(store, 'queue');
      if (!Array.isArray(value)) return [];
      return value.filter(isTelemetryEvent);
    },
    writeQueue: (events) => {
      pendingQueue = writeJson(store, 'queue', events) ? undefined : events.slice();
      if (pendingQueue?.length === 0) removeStored(store, 'queue');
    },
  };
}
