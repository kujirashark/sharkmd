// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 仅模拟 Worker 消息通道和资源请求。真实词典必须像浏览器的 Response 一样读取，
// 直接把 Node Buffer 传给 nspell 会掩盖浏览器 Uint8Array 的解码问题。
let scope: EventTarget;
const postMessage = vi.fn();

function send(data: unknown) {
  scope.dispatchEvent(new MessageEvent('message', { data }));
}

beforeEach(async () => {
  vi.resetModules();
  scope = new EventTarget();
  postMessage.mockClear();
  vi.stubGlobal('self', Object.assign(scope, { postMessage }));
  await import('./spell-worker');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('拼写检查的 Worker 和词典', () => {
  it('加载随应用分发的英文词典，保留词语位置、建议和每次扫描的序号', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      const name = url.split('/').pop();
      if (name !== 'en_US.aff' && name !== 'en_US.dic') throw new Error('意外的词典请求');
      return new Response(
        await readFile(`src/editor/extensions/spell-check/dictionaries/${name}`, 'utf8'),
      );
    });
    send({ type: 'init', lang: 'en-US' });
    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith({ type: 'ready' }), {
      timeout: 5000,
    });
    send({ type: 'scan', seq: 2, text: 'hello world speling' });
    expect(postMessage).toHaveBeenLastCalledWith({
      type: 'result',
      seq: 2,
      misspells: [
        { word: 'speling', from: 12, to: 19, suggestions: expect.arrayContaining(['spelling']) },
      ],
    });
    send({ type: 'scan', seq: 3, text: 'hello world spelling' });
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'result', seq: 3, misspells: [] });
  });

  it('忽略无效消息，未初始化和不支持的语言分别报错', async () => {
    send(null);
    expect(postMessage).not.toHaveBeenCalled();
    send({ type: 'scan', seq: 1, text: 'hello' });
    expect(postMessage).toHaveBeenCalledWith({
      type: 'error',
      message: expect.stringContaining('init'),
    });
    send({ type: 'init', lang: 'unknown' });
    await vi.waitFor(() =>
      expect(postMessage).toHaveBeenLastCalledWith({
        type: 'error',
        message: expect.stringContaining('unknown'),
      }),
    );
  });

  it('词典资源缺失时返回状态码，不发送就绪消息', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    send({ type: 'init', lang: 'en-US' });
    await vi.waitFor(() =>
      expect(postMessage).toHaveBeenCalledWith({
        type: 'error',
        message: expect.stringContaining('404'),
      }),
    );
    expect(postMessage).toHaveBeenCalledTimes(1);
  });
});
