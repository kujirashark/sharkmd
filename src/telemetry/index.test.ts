import { describe, it, expect, vi } from 'vitest';
import { TelemetryClient, createFetchTransport, isHttpsEndpoint } from './index';
import { createLocalStorageStorage, createMemoryStorage } from './storage';
import { MAX_STRING_LENGTH, sanitizeFields } from './types';
import type { TelemetryEnvelope } from './types';
import type { RandomSource } from './install-id';

/** 每次调用返回不同字节，保证「重置后 ID 不同」可测。 */
function sequentialRandom(): RandomSource {
  let seed = 0;
  return (length: number) => {
    seed += 1;
    return new Uint8Array(length).fill(seed % 256);
  };
}

function captureTransport(sendResult: () => boolean = () => true) {
  const sent: TelemetryEnvelope[] = [];
  const transport = {
    send: vi.fn(async (envelope: TelemetryEnvelope) => {
      sent.push(envelope);
      return sendResult();
    }),
  };
  return { transport, sent };
}

function makeClient() {
  const storage = createMemoryStorage();
  const { transport, sent } = captureTransport();
  const client = new TelemetryClient({
    storage,
    platform: 'windows',
    version: '0.5.0',
    endpoint: 'https://telemetry.example.com/events',
    transport,
    random: sequentialRandom(),
    now: () => 1700000000000,
  });
  return { client, storage, transport, sent };
}

function makeBacking() {
  const values = new Map<string, string>();
  return {
    full: false,
    getItem: (key: string) => values.get(key) ?? null,
    setItem(key: string, value: string) {
      if (this.full) throw new DOMException('存储空间已满', 'QuotaExceededError');
      values.set(key, value);
    },
    removeItem: (key: string) => values.delete(key),
  };
}

describe('telemetry client — 隐私与开关（FR-10 / EX-12）', () => {
  it('首次启动未明示同意时，track 与 flush 均不出网、不入队', async () => {
    const { client, storage, transport } = makeClient();
    expect(client.consent).toBe('unknown');
    client.track('app_installed');
    await client.flush();
    expect(transport.send).not.toHaveBeenCalled();
    expect(storage.readQueue()).toHaveLength(0);
  });

  it('用户关闭埋点后零上报，并清空此前排队的事件', async () => {
    const { client, storage, transport } = makeClient();
    client.setConsent('opted_in');
    client.track('export_completed', { format: 'docx', success: true });
    expect(storage.readQueue()).toHaveLength(1);

    client.setConsent('opted_out');
    client.track('app_active', { dayIndex: 1 });
    const ok = await client.flush();

    expect(ok).toBe(false);
    expect(transport.send).not.toHaveBeenCalled();
    expect(storage.readQueue()).toHaveLength(0);
  });

  it('事件体不含文档内容、文件名、路径、标题与密钥（抓包等价断言）', async () => {
    const { client, sent } = makeClient();
    client.setConsent('opted_in');
    client.track('export_completed', {
      format: 'docx',
      templateId: 'cn-tech',
      durationMs: 1234,
      success: true,
      batch: false,
      content: '# 机密文档正文',
      fileName: '合同.md',
      filePath: 'D:/docs/合同.md',
      title: '2026 年度合同',
      apiKey: 'sk-should-not-leak',
      markdown: '**secret**',
    });
    await client.flush();

    const fields = sent[0].events[0].fields;
    expect(Object.keys(fields).sort()).toEqual(
      ['batch', 'durationMs', 'format', 'success', 'templateId'].sort(),
    );
    const serialized = JSON.stringify(sent[0]);
    expect(serialized).not.toContain('机密');
    expect(serialized).not.toContain('合同.md');
    expect(serialized).not.toContain('D:/docs');
    expect(serialized).not.toContain('sk-should-not-leak');
    expect(sent[0].installId).toMatch(/^[0-9a-f]{32}$/);
  });

  it('白名单之外的字段一律丢弃，未知事件名不入队', () => {
    const { client, storage } = makeClient();
    client.setConsent('opted_in');
    client.track('export_completed', { format: 'pdf', extra: 'leak', orderId: 'ORD-1' });
    client.track('order_paid', { orderId: 'ORD-1', amountCents: 2900 });

    expect(storage.readQueue()).toHaveLength(1);
    expect(storage.readQueue()[0].fields).toEqual({ format: 'pdf' });
  });

  it('类型不符与超长字符串被丢弃', () => {
    const fields = sanitizeFields('export_completed', {
      format: 'x'.repeat(MAX_STRING_LENGTH + 1),
      durationMs: '1234',
      success: true,
      batch: null,
      templateId: 42,
    });
    expect(fields).toEqual({ success: true });
  });

  it('app_installed 自动补齐匿名 ID / 平台 / 版本', () => {
    const { client, storage } = makeClient();
    client.setConsent('opted_in');
    client.track('app_installed');
    expect(storage.readQueue()[0].fields).toEqual({
      installId: client.anonymousInstallId,
      platform: 'windows',
      version: '0.5.0',
    });
  });
});

describe('telemetry client — 出网与队列（DEP-04 未就绪期）', () => {
  it('未配置端点时只排队，不产生任何出网请求', async () => {
    const storage = createMemoryStorage();
    const { transport } = captureTransport();
    const client = new TelemetryClient({
      storage,
      platform: 'windows',
      version: '0.5.0',
      transport,
      random: sequentialRandom(),
    });
    client.setConsent('opted_in');
    client.track('app_active', { dayIndex: 0 });
    const ok = await client.flush();

    expect(ok).toBe(false);
    expect(transport.send).not.toHaveBeenCalled();
    expect(storage.readQueue()).toHaveLength(1);
  });

  it('非 https 端点拒绝出网且保留队列', async () => {
    const storage = createMemoryStorage();
    const { transport } = captureTransport();
    const client = new TelemetryClient({
      storage,
      platform: 'windows',
      version: '0.5.0',
      endpoint: 'http://telemetry.example.com/events',
      transport,
      random: sequentialRandom(),
    });
    client.setConsent('opted_in');
    client.track('app_active', { dayIndex: 0 });

    expect(isHttpsEndpoint('https://a.example.com')).toBe(true);
    expect(isHttpsEndpoint('http://a.example.com')).toBe(false);
    expect(isHttpsEndpoint('not a url')).toBe(false);
    expect(await client.flush()).toBe(false);
    expect(transport.send).not.toHaveBeenCalled();
    expect(storage.readQueue()).toHaveLength(1);
  });

  it('https 端点 flush 成功后清空队列，并带上信封元数据', async () => {
    const { client, storage, sent } = makeClient();
    client.setConsent('opted_in');
    client.track('app_active', { dayIndex: 7 });
    client.track('pro_entry_viewed', { placement: 'export-panel' });

    expect(await client.flush()).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].platform).toBe('windows');
    expect(sent[0].version).toBe('0.5.0');
    expect(sent[0].events.map((e) => e.name)).toEqual(['app_active', 'pro_entry_viewed']);
    expect(storage.readQueue()).toHaveLength(0);
  });

  it('发送失败保留队列，重试成功才清空', async () => {
    const storage = createMemoryStorage();
    let result = false;
    const { transport, sent } = captureTransport(() => result);
    const client = new TelemetryClient({
      storage,
      platform: 'windows',
      version: '0.5.0',
      endpoint: 'https://telemetry.example.com/events',
      transport,
      random: sequentialRandom(),
    });
    client.setConsent('opted_in');
    client.track('app_active', { dayIndex: 0 });

    expect(await client.flush()).toBe(false);
    expect(storage.readQueue()).toHaveLength(1);

    result = true;
    expect(await client.flush()).toBe(true);
    expect(sent).toHaveLength(2);
    expect(storage.readQueue()).toHaveLength(0);
  });

  it('队列达到上限时丢弃最旧事件，不阻塞业务', () => {
    const storage = createMemoryStorage();
    const client = new TelemetryClient({
      storage,
      platform: 'windows',
      version: '0.5.0',
      maxQueue: 2,
      random: sequentialRandom(),
    });
    client.setConsent('opted_in');
    client.track('app_active', { dayIndex: 0 });
    client.track('app_active', { dayIndex: 1 });
    client.track('app_active', { dayIndex: 2 });

    expect(storage.readQueue().map((e) => e.fields.dayIndex)).toEqual([1, 2]);
  });
});

describe('telemetry — 匿名 ID 与持久化', () => {
  it('匿名 ID 可重置、格式合法且重置后不同', () => {
    const { client, storage } = makeClient();
    const before = client.anonymousInstallId;
    expect(before).toMatch(/^[0-9a-f]{32}$/);
    const after = client.resetInstallId();
    expect(after).toMatch(/^[0-9a-f]{32}$/);
    expect(after).not.toBe(before);
    expect(storage.readInstallId()).toBe(after);
  });

  it('重置匿名 ID 只上报一条无字段计数事件，不携带旧 ID（TR-04）', async () => {
    const { client, sent } = makeClient();
    client.setConsent('opted_in');
    const before = client.anonymousInstallId;
    const after = client.resetInstallId();
    expect(await client.flush()).toBe(true);

    expect(sent).toHaveLength(1);
    expect(sent[0].installId).toBe(after);
    expect(sent[0].events).toHaveLength(1);
    expect(sent[0].events[0].name).toBe('install_id_reset');
    expect(sent[0].events[0].fields).toEqual({});
    expect(JSON.stringify(sent[0])).not.toContain(before);
  });

  it('存储写满时仅在本次运行记住首启选择，恢复写入后重新以磁盘为准', () => {
    const backing = makeBacking();
    backing.full = true;
    const storage = createLocalStorageStorage(backing);
    storage.writeConsent('opted_out');
    expect(storage.readConsent()).toBe('opted_out');
    const next = createLocalStorageStorage(backing);
    expect(next.readConsent()).toBe('unknown');

    backing.full = false;
    storage.writeConsent('opted_in');
    expect(next.readConsent()).toBe('opted_in');
    next.writeConsent('opted_out');
    expect(storage.readConsent()).toBe('opted_out');
  });

  it.each([true, false])(
    '撤回同意立即生效，允许删除时清除旧授权和队列（可删除：%s）',
    async (canDelete) => {
      const backing = makeBacking();
      const storage = createLocalStorageStorage(backing);
      const { transport } = captureTransport();
      const client = new TelemetryClient({
        storage,
        platform: 'windows',
        version: '0.5.0',
        endpoint: 'https://telemetry.example.com/events',
        transport,
      });
      client.setConsent('opted_in');
      client.track('app_installed');
      expect(storage.readQueue()).toHaveLength(1);
      backing.full = true;
      if (!canDelete) {
        backing.removeItem = () => {
          throw new DOMException('存储只读', 'SecurityError');
        };
      }
      client.setConsent('opted_out');
      expect(client.consent).toBe('opted_out');
      client.track('app_active');
      expect(storage.readQueue()).toEqual([]);
      expect(await client.flush()).toBe(false);
      expect(transport.send).not.toHaveBeenCalled();
      if (canDelete) {
        const next = createLocalStorageStorage(backing);
        expect(next.readConsent()).toBe('unknown');
        expect(next.readQueue()).toEqual([]);
      }
    },
  );

  it('损坏的本地队列与非法事件不会被读出上报', () => {
    const backing = makeBacking();
    backing.setItem('sharkmd.telemetry.queue', 'not-json');
    const storage = createLocalStorageStorage(backing);
    expect(storage.readQueue()).toEqual([]);

    backing.setItem(
      'sharkmd.telemetry.queue',
      JSON.stringify([
        { name: 'app_active', at: 1, fields: { dayIndex: 1 } },
        { name: 'order_paid', at: 2, fields: { orderId: 'ORD-1' } },
        { name: 'app_active', at: 3, fields: { filePath: 'D:/secret.md' } },
      ]),
    );
    expect(storage.readQueue()).toHaveLength(1);
    expect(storage.readQueue()[0].fields).toEqual({ dayIndex: 1 });
  });

  it('fetch transport 在非 2xx 时返回 false', async () => {
    const fetcher = vi.fn(async () => ({ ok: false }) as Response);
    const transport = createFetchTransport('https://telemetry.example.com/events', fetcher);
    const ok = await transport.send({
      installId: 'a'.repeat(32),
      platform: 'windows',
      version: '0.5.0',
      events: [],
    });
    expect(ok).toBe(false);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
