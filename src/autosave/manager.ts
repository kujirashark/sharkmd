import { tauri, errorMessage } from '../tauri/client';
import { serializeMarkdown } from '../editor/bridge';
import { useTabsStore, type Tab } from '../tabs/store';

interface Opts {
  getTab?: (id: string) => Tab | undefined;
  debounceMs?: number;
}

export function createAutoSave({
  getTab = (id) => useTabsStore.getState().tabs.find((t) => t.id === id),
  debounceMs = 300,
}: Opts = {}) {
  const timers = new Map<string, number>();
  const writes = new Map<string, { tab: Tab; done: Promise<void> }>();
  let stopped = false;

  function cancel(id: string) {
    window.clearTimeout(timers.get(id));
    timers.delete(id);
  }

  async function write(tab: Tab) {
    const draftId = tab.recoveryId ?? tab.id;
    try {
      // 先保留快照，正文写入失败时下次启动仍可恢复。草稿目录不可写时仍尝试保存正文。
      const snapshot = JSON.stringify({ ...tab.content, format: tab.format });
      await tauri.saveDraft(draftId, snapshot, tab.path).catch(() => undefined);
      const md = serializeMarkdown(tab.content);
      const { mtimeMs } = tab.format ? await tauri.saveDocument(tab.path, md, tab.format)
        : await tauri.saveFile(tab.path, md);
      useTabsStore.getState().markSaved(tab, mtimeMs);
      await tauri.deleteDraft(draftId).catch(() => undefined);
    } catch (error) {
      useTabsStore.getState().markSaveFailed(tab, errorMessage(error));
      throw error;
    }
  }

  function save(id: string): Promise<void> {
    cancel(id);
    const tab = getTab(id);
    if (!tab || stopped) return Promise.resolve();
    const previous = writes.get(id);
    if (previous?.tab.content === tab.content) return previous.done;

    // 手动、自动和关闭时保存都走同一队列。前次失败不妨碍新版本重试。
    const done = (previous ? previous.done.catch(() => undefined).then(() => write(tab)) : write(tab))
      .finally(() => {
        if (writes.get(id)?.done === done) writes.delete(id);
      });
    writes.set(id, { tab, done });
    return done;
  }

  return {
    save,
    cancel,
    finish(id: string) {
      const tab = getTab(id);
      return tab?.dirty && !tab.restored ? save(id) : writes.get(id)?.done ?? Promise.resolve();
    },
    schedule(id: string) {
      if (stopped) return;
      cancel(id);
      timers.set(id, window.setTimeout(() => {
        void save(id).catch(() => undefined); // 状态栏展示错误，避免每次输入都弹窗。
      }, debounceMs));
    },
    isOurWrite(path: string) {
      return Array.from(writes.values()).some(({ tab }) => tab.path === path);
    },
    stop() {
      stopped = true;
      timers.forEach((_, id) => cancel(id));
    },
  };
}
