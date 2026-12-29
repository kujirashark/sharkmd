import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createAutoSave } from './manager';
import { useTabsStore } from '../tabs/store';

vi.mock('../tauri/client', () => ({
  tauri: {
    saveFile: vi.fn().mockResolvedValue({ mtimeMs: 1 }),
    saveDraft: vi.fn().mockResolvedValue(undefined),
    deleteDraft: vi.fn().mockResolvedValue(undefined),
  },
  errorMessage: (e: Error) => e.message,
}));

import { tauri } from '../tauri/client';

describe('autosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(tauri.saveFile).mockClear();
    vi.mocked(tauri.saveDraft).mockClear();
    vi.mocked(tauri.deleteDraft).mockClear();
    useTabsStore.setState({ tabs: [], activeId: null });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves after debounce', async () => {
    useTabsStore.setState({ tabs: [], activeId: null });
    const id = useTabsStore.getState().addTab({
      path: '/a.md',
      title: 'a',
      content: { type: 'doc' },
      mtimeMs: 0,
    });
    const m = createAutoSave({ getTab: () => useTabsStore.getState().tabs[0] });
    m.schedule(id);
    expect(tauri.saveFile).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(350);
    expect(tauri.saveFile).toHaveBeenCalledWith('/a.md', expect.any(String));
    expect(tauri.saveDraft).toHaveBeenCalled();
  });

  function edit(path: string, text: string) {
    const store = useTabsStore.getState();
    const id = store.addTab({ path, title: path, mtimeMs: 0, content: { type: 'doc' } });
    store.updateContent(id, { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
    return id;
  }

  it('快速切换后两个文件各自保存，记录时间并清除脏标记', async () => {
    const manager = createAutoSave();
    manager.schedule(edit('/a.md', '甲'));
    manager.schedule(edit('/b.md', '乙'));
    await vi.advanceTimersByTimeAsync(300);
    expect(tauri.saveFile).toHaveBeenCalledWith('/a.md', '甲\n');
    expect(tauri.saveFile).toHaveBeenCalledWith('/b.md', '乙\n');
    expect(tauri.deleteDraft).toHaveBeenCalledTimes(2);
    expect(useTabsStore.getState().tabs.every((tab) => !tab.dirty && tab.mtimeMs === 1)).toBe(true);
  });

  it('手动保存与自动保存串行执行，旧回调不能撤销输入或提前标记已保存', async () => {
    const manager = createAutoSave();
    let release!: () => void;
    vi.mocked(tauri.saveFile).mockImplementationOnce(() => new Promise((resolve) => {
      release = () => resolve({ mtimeMs: 12 });
    }));
    const id = edit('/a.md', '旧');
    manager.schedule(id);
    const first = manager.save(id);
    await vi.advanceTimersByTimeAsync(350);
    expect(manager.isOurWrite('/a.md')).toBe(true);
    manager.schedule(edit('/a.md', '新'));
    const latest = useTabsStore.getState().tabs[0].content;
    await vi.advanceTimersByTimeAsync(300);
    expect(tauri.saveFile).toHaveBeenCalledTimes(1);
    release();
    await first;
    expect(useTabsStore.getState().tabs[0]).toMatchObject({ dirty: true, mtimeMs: 12, content: latest });
    await manager.finish(id);
    expect(tauri.saveFile).toHaveBeenCalledTimes(2);
    expect(tauri.saveFile).toHaveBeenLastCalledWith('/a.md', '新\n');
    expect(useTabsStore.getState().tabs[0].dirty).toBe(false);
    expect(manager.isOurWrite('/a.md')).toBe(false);
  });

  it('保存失败保留草稿和错误，重试成功后清理', async () => {
    const manager = createAutoSave();
    const id = edit('/a.md', '未保存');
    vi.mocked(tauri.saveFile).mockRejectedValueOnce(new Error('磁盘已满'));
    manager.schedule(id);
    await vi.advanceTimersByTimeAsync(300);
    expect(tauri.deleteDraft).not.toHaveBeenCalled();
    expect(useTabsStore.getState().tabs[0]).toMatchObject({ dirty: true, saveError: '磁盘已满' });
    expect(manager.isOurWrite('/a.md')).toBe(false);
    await manager.save(id);
    expect(tauri.deleteDraft).toHaveBeenCalledWith(id);
    expect(useTabsStore.getState().tabs[0].saveError).toBeUndefined();
  });

  it('未编辑的恢复稿关闭时保留磁盘原件和草稿，手动保存才覆盖', async () => {
    const manager = createAutoSave();
    const id = useTabsStore.getState().addTab({ path: '/a.md', title: 'a', content: { type: 'doc' }, mtimeMs: 0, recoveryId: 'draft' });
    await manager.finish(id);
    expect(tauri.saveFile).not.toHaveBeenCalled();
    await manager.save(id);
    expect(tauri.deleteDraft).toHaveBeenCalledWith('draft');
  });

  it('stops after stop()', async () => {
    useTabsStore.setState({ tabs: [], activeId: null });
    const id = useTabsStore.getState().addTab({
      path: '/a.md',
      title: 'a',
      content: { type: 'doc' },
      mtimeMs: 0,
    });
    const m = createAutoSave({ getTab: () => useTabsStore.getState().tabs[0] });
    m.schedule(id);
    m.stop();
    vi.advanceTimersByTime(1000);
    expect(tauri.saveFile).not.toHaveBeenCalled();
  });
});
