import { create } from 'zustand';
import type { JSONContent } from '@tiptap/core';
import { hashPath } from '../utils/hash-path';
import type { TextFormat } from '../tauri/client';

export interface Tab {
  id: string;
  path: string;
  title: string;
  dirty: boolean;
  content: JSONContent;
  mtimeMs: number;
  format?: TextFormat;
  saveError?: string;
  /** 从草稿恢复后，首次明确保存或继续编辑前保留磁盘原件。 */
  recoveryId?: string;
  restored?: boolean;
  /**
   * Optional cursor target set by SearchPanel when opening a file.
   * The Editor consumes it once on mount: it converts the (line, col)
   * pair to a ProseMirror position and calls setTextSelection.
   */
  initialJump?: { line: number; col: number };
}

interface TabsState {
  tabs: Tab[];
  activeId: string | null;
  addTab: (t: Omit<Tab, 'dirty' | 'id'>) => string;
  closeTab: (id: string) => void;
  setActive: (id: string) => void;
  updateContent: (id: string, content: JSONContent, dirty?: boolean) => void;
  markSaved: (snapshot: Tab, mtimeMs: number) => void;
  markSaveFailed: (snapshot: Tab, error: string) => void;
  reload: (id: string, content: JSONContent, mtimeMs: number, format?: TextFormat) => void;
  clearJump: (id: string) => void;
}

export const useTabsStore = create<TabsState>((set, get) => ({
  tabs: [],
  activeId: null,
  addTab: (t) => {
    const id = hashPath(t.path);
    const existing = get().tabs.find((x) => x.id === id);
    if (existing) {
      set({ activeId: id, ...(t.initialJump ? {
        tabs: get().tabs.map((tab) => tab.id === id ? { ...tab, initialJump: t.initialJump } : tab),
      } : {}) });
      return id;
    }
    const tab: Tab = { id, dirty: !!t.recoveryId, restored: !!t.recoveryId, ...t };
    set({ tabs: [...get().tabs, tab], activeId: id });
    return id;
  },
  closeTab: (id) => {
    const tabs = get().tabs.filter((t) => t.id !== id);
    const activeId = get().activeId === id ? tabs[0]?.id ?? null : get().activeId;
    set({ tabs, activeId });
  },
  setActive: (id) => set({ activeId: id }),
  updateContent: (id, content, dirty = true) => {
    set({ tabs: get().tabs.map((t) => (t.id === id ? { ...t, content, dirty, restored: false } : t)) });
  },
  markSaved: (snapshot, mtimeMs) => {
    set({ tabs: get().tabs.map((t) => {
      if (t.id !== snapshot.id) return t;
      // 保存期间可能已继续输入。旧请求只更新磁盘时间，绝不回填旧正文。
      if (t.content !== snapshot.content) return { ...t, mtimeMs };
      return { ...t, mtimeMs, dirty: false, saveError: undefined, restored: false, recoveryId: undefined };
    }) });
  },
  markSaveFailed: (snapshot, saveError) => {
    set({ tabs: get().tabs.map((t) => t.id === snapshot.id && t.content === snapshot.content
      ? { ...t, dirty: true, saveError } : t) });
  },
  reload: (id, content, mtimeMs, format) => {
    set({ tabs: get().tabs.map((t) => t.id === id
      ? { ...t, content, mtimeMs, format, dirty: false, saveError: undefined, restored: false, recoveryId: undefined } : t) });
  },
  clearJump: (id) => {
    set({ tabs: get().tabs.map((t) => t.id === id ? { ...t, initialJump: undefined } : t) });
  },
}));
