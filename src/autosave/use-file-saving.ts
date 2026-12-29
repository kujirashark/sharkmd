import { useCallback, useEffect, useRef } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useTabsStore } from '../tabs/store';
import { tauri, errorMessage } from '../tauri/client';
import { parseMarkdown } from '../editor/bridge';
import i18n from '../i18n';
import { createAutoSave } from './manager';

export function useFileSaving(activePath?: string) {
  const manager = useRef<ReturnType<typeof createAutoSave> | null>(null);

  // 每个窗口共用一个保存队列。切换标签不会移除其他文档待执行的保存。
  useEffect(() => {
    const saves = createAutoSave();
    manager.current = saves;
    return () => {
      saves.stop();
      manager.current = null;
    };
  }, []);

  const schedule = useCallback((id: string) => manager.current?.schedule(id), []);
  const saveActive = useCallback(async () => {
    const { tabs, activeId } = useTabsStore.getState();
    const tab = tabs.find((item) => item.id === activeId);
    if (!tab?.dirty) return;
    try {
      await manager.current?.save(tab.id);
    } catch (error) {
      window.alert(i18n.t('message.saveFailure', { error: errorMessage(error) }));
    }
  }, []);

  const canClose = useCallback(async (id: string) => {
    const saves = manager.current;
    if (!saves) return false;
    try {
      await saves.finish(id);
    } catch (error) {
      const tab = useTabsStore.getState().tabs.find((item) => item.id === id);
      if (!tab?.saveError) return false;
      return window.confirm(i18n.t('message.closeAfterFailure', { path: tab.path, error: errorMessage(error) }));
    }
    const current = useTabsStore.getState().tabs.find((item) => item.id === id);
    // 等待磁盘期间又输入了新内容时，保留标签。未修改的恢复稿仍在草稿目录中。
    return !current?.dirty || !!current.restored;
  }, []);

  const closeTab = useCallback(async (id: string) => {
    if (await canClose(id)) useTabsStore.getState().closeTab(id);
  }, [canClose]);

  useEffect(() => {
    if (!isTauri()) return;
    let closing = false;
    const unlisten = getCurrentWindow().onCloseRequested(async (event) => {
      if (closing) { event.preventDefault(); return; }
      closing = true;
      const snapshots = useTabsStore.getState().tabs;
      const results = await Promise.all(snapshots.map((tab) => canClose(tab.id)));
      const changed = useTabsStore.getState().tabs.some((tab) => tab.dirty &&
        !snapshots.some((old) => old.id === tab.id && old.content === tab.content));
      if (changed || !results.every(Boolean)) event.preventDefault();
      closing = false;
    });
    return () => { void unlisten.then((off) => off()); };
  }, [canClose]);

  useEffect(() => {
    if (!activePath) return;
    void tauri.watch(activePath).catch(() => undefined);
  }, [activePath]);

  useEffect(() => {
    if (!isTauri()) return;
    const loading = new Set<string>();
    const unlisten = listen<{ path: string; mtimeMs: number }>('fs:external-change', async ({ payload }) => {
      const { path, mtimeMs } = payload;
      const { tabs, activeId } = useTabsStore.getState();
      const tab = tabs.find((item) => item.id === activeId && item.path === path);
      const saves = manager.current;
      if (!tab || !saves || saves.isOurWrite(path) || loading.has(path) || mtimeMs <= tab.mtimeMs) return;
      if (!window.confirm(i18n.t('message.externalChangeConfirm', { path }))) return;
      loading.add(path);
      saves.cancel(tab.id);
      try {
        const file = await tauri.openFile(path);
        const current = useTabsStore.getState().tabs.find((item) => item.id === tab.id);
        if (current?.content !== tab.content || saves.isOurWrite(path)) return;
        useTabsStore.getState().reload(tab.id, parseMarkdown(file.text), file.mtimeMs, file.format);
      } catch (error) {
        window.alert(i18n.t('message.cannotOpen', { error: errorMessage(error) }));
      } finally {
        loading.delete(path);
      }
    });
    return () => { void unlisten.then((off) => off()); };
  }, []);

  return { schedule, saveActive, closeTab };
}
