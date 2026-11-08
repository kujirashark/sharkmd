/**
 * 匿名埋点事件契约：与 PRD v1.1 第 10.2 节客户端事件表对齐。
 * 订单 / 授权 / 退款指标一律由服务端订单系统出数，不在此登记（评审 TR-04）。
 */
export const TELEMETRY_EVENT_NAMES = [
  'app_installed',
  'app_active',
  'export_completed',
  'pro_entry_viewed',
  'telemetry_opt_out',
  'install_id_reset',
] as const;

export type TelemetryEventName = (typeof TELEMETRY_EVENT_NAMES)[number];

export type FieldType = 'string' | 'number' | 'boolean' | 'null';

export type FieldValue = string | number | boolean | null;

/**
 * 事件字段白名单 + 类型约束。未列出的键一律丢弃，类型不符或超长的值也丢弃。
 * 这是 NFR-06「文档内容 / 文件名 / 路径禁止上报」的可执行落点（评审 TR-01）。
 */
export const EVENT_FIELD_SCHEMA: Readonly<
  Record<TelemetryEventName, Readonly<Record<string, FieldType>>>
> = {
  app_installed: { installId: 'string', platform: 'string', version: 'string' },
  app_active: { installId: 'string', dayIndex: 'number' },
  export_completed: {
    format: 'string',
    templateId: 'string',
    durationMs: 'number',
    success: 'boolean',
    batch: 'boolean',
  },
  pro_entry_viewed: { placement: 'string' },
  telemetry_opt_out: {},
  /** 仅计数：用于看板聚合扣减重置 ID 造成的新安装虚增，禁止携带旧 ID（TR-04）。 */
  install_id_reset: {},
};

/** 即使白名单被误改，也禁止这些键进入事件体（双保险）。 */
export const FORBIDDEN_FIELD_KEYS: readonly string[] = [
  'content',
  'text',
  'body',
  'markdown',
  'doc',
  'document',
  'fileName',
  'filename',
  'filePath',
  'path',
  'title',
  'activationCode',
  'licenseKey',
  'apiKey',
  'email',
  'userId',
];

/** 单个字符串字段上限，防止把文档内容塞进看似合法的字段。 */
export const MAX_STRING_LENGTH = 128;

export interface TelemetryEvent {
  name: TelemetryEventName;
  /** 本地采集时间，仅用于队列排序；业务时间一律以服务端为准（评审 FS-04）。 */
  at: number;
  fields: Readonly<Record<string, FieldValue>>;
}

/** 上报信封：匿名 ID 放在信封而非 fields，保持 PRD 10.2 字段表纯净（评审 TR-04）。 */
export interface TelemetryEnvelope {
  installId: string;
  platform: string;
  version: string;
  events: readonly TelemetryEvent[];
}

export function isTelemetryEventName(value: string): value is TelemetryEventName {
  return (TELEMETRY_EVENT_NAMES as readonly string[]).includes(value);
}

function matchesType(value: unknown, expected: FieldType): boolean {
  if (value === null) return expected === 'null';
  switch (expected) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return false;
    default:
      return false;
  }
}

/** 按白名单裁剪任意输入；返回的对象保证不含禁用键、不含超长字符串。 */
export function sanitizeFields(
  name: TelemetryEventName,
  raw: unknown,
): Record<string, FieldValue> {
  const schema = EVENT_FIELD_SCHEMA[name];
  const out: Record<string, FieldValue> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;

  const source = raw as Record<string, unknown>;
  for (const key of Object.keys(schema)) {
    if (FORBIDDEN_FIELD_KEYS.includes(key)) continue;
    const value = source[key];
    if (!matchesType(value, schema[key])) continue;
    if (typeof value === 'string' && value.length > MAX_STRING_LENGTH) continue;
    out[key] = value as FieldValue;
  }
  return out;
}

/** 反序列化时校验结构，损坏的本地队列不得被上报。 */
export function isTelemetryEvent(value: unknown): value is TelemetryEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.name !== 'string' || !isTelemetryEventName(candidate.name)) return false;
  if (typeof candidate.at !== 'number' || !Number.isFinite(candidate.at)) return false;
  if (!candidate.fields || typeof candidate.fields !== 'object' || Array.isArray(candidate.fields)) {
    return false;
  }
  const schema = EVENT_FIELD_SCHEMA[candidate.name];
  const fields = candidate.fields as Record<string, unknown>;
  return Object.keys(fields).every(
    (key) =>
      Object.prototype.hasOwnProperty.call(schema, key) &&
      !FORBIDDEN_FIELD_KEYS.includes(key) &&
      matchesType(fields[key], schema[key]),
  );
}
