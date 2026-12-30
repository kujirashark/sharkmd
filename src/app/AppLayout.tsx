import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { useTranslation } from 'react-i18next';
import type { Editor as TiptapEditor } from '@tiptap/core';
import { TabsBar } from '../tabs/TabsBar';
import { SidebarTabs, type SidebarTab } from './SidebarTabs';
import { extractHeadings, type Heading } from '../sidebar/Outline';
import { Editor } from '../editor/Editor';
import { Toolbar } from '../editor/Toolbar';
import { FindBar } from '../editor/FindBar';
import { MenuBar } from './MenuBar';
import { DocumentDialogs, type DocumentAction } from './DocumentDialogs';
import { Welcome } from './Welcome';
import { StatusBar } from './StatusBar';
import { useTabsStore, type Tab } from '../tabs/store';
import { tauri, errorMessage, updateSettings } from '../tauri/client';
import { markdownExtensions, useExternalFiles } from '../tauri/use-external-files';
import { parseMarkdown } from '../editor/bridge';
import { useFileSaving } from '../autosave/use-file-saving';
import { useThemeStore, type ThemeName } from '../theme/store';
import i18n from '../i18n';
import type { SearchPanelHandle } from '../sidebar/SearchPanel';
import type { Misspell } from '../editor/extensions/spell-check/scan';
import { subscribeMisspellings, type SpellCheckStorage } from '../editor/extensions/spell-check';
import { UpdaterPanel } from '../settings/UpdaterPanel';
import { PrivacyDialog } from '../settings/PrivacyDialog';
import { telemetry } from '../telemetry/runtime';

export function AppLayout() {
  const { t } = useTranslation();
  const active = useTabsStore((s) => s.tabs.find((tab) => tab.id === s.activeId));
  const activeId = active?.id ?? null;
  const { schedule, saveActive, closeTab } = useFileSaving(active?.path);
  const [rootPath, setRootPath] = useState('');
  // 切换或关闭标签时不能让工具栏继续操作上一个编辑器。
  const [ready, setReady] = useState<{ id: string; editor: TiptapEditor } | null>(null);
  const editor = ready && ready.id === activeId && !ready.editor.isDestroyed ? ready.editor : null;
  const [fileTreeKey, setFileTreeKey] = useState(0);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('files');
  const [showSidebar, setShowSidebar] = useState(false);
  const [action, setAction] = useState<DocumentAction | null>(null);
  const directory = active?.path.match(/^.*[\\/]/)?.[0] || rootPath;
  const [findOpen, setFindOpen] = useState(false);
  const [spellcheckEnabled, setSpellcheckEnabled] = useState(false);
  const [spellcheckLang, setSpellcheckLang] = useState<'en-US' | 'zh-CN'>('en-US');
  const searchPanelRef = useRef<SearchPanelHandle>(null);
  const [misspellings, setMisspellings] = useState<Misspell[]>([]);
  const [showUpdater, setShowUpdater] = useState(false);
  const [privacyRequired] = useState(() => telemetry.consent === 'unknown');
  const [showPrivacy, setShowPrivacy] = useState(() => telemetry.consent === 'unknown');
  const headings = useMemo(() => active ? extractHeadings(active.content) : [], [active]);

  const closePrivacy = useCallback(() => {
    if (telemetry.consent !== 'unknown') setShowPrivacy(false);
  }, []);

  useEffect(() => {
    if (telemetry.consent === 'opted_in') telemetry.track('app_active', { dayIndex: 0 });
  }, []);

  useEffect(() => {
    let cancelled = false;
    tauri.getSettings().then((s) => {
      if (cancelled) return;
      useThemeStore.getState().setTheme(s.theme as ThemeName);
      if (s.lastRootPath) {
        setRootPath(s.lastRootPath);
        setShowSidebar(true);
      }
      if (s.language) void i18n.changeLanguage(s.language);
      setSpellcheckEnabled(!!s.spellcheckEnabled);
      if (s.spellcheckLang === 'en-US' || s.spellcheckLang === 'zh-CN') setSpellcheckLang(s.spellcheckLang);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    setAction(null);
    if (!activeId) {
      setReady(null);
      setFindOpen(false);
    }
  }, [activeId]);

  useEffect(() => {
    const storage = editor?.storage.spellCheck as SpellCheckStorage | undefined;
    setMisspellings(storage?.misspellings ?? []);
    if (editor) return subscribeMisspellings(setMisspellings);
  }, [editor]);

  const openFileByPath = useCallback(async (path: string, jumpTo?: Tab['initialJump']) => {
    try {
      const { tabs, addTab } = useTabsStore.getState();
      const existing = tabs.find((tab) => tab.path === path);
      if (existing) {
        addTab({ ...existing, initialJump: jumpTo });
        return;
      }
      const fc = await tauri.openFile(path);
      addTab({
        path, title: path.split(/[\\/]/).pop() || path,
        content: parseMarkdown(fc.text), mtimeMs: fc.mtimeMs, format: fc.format, initialJump: jumpTo,
      });
    } catch (error) {
      window.alert(t('message.cannotOpen', { error: errorMessage(error) }));
    }
  }, [t]);

  useExternalFiles(openFileByPath);

  const createFile = useCallback(async (path: string) => {
    try {
      await tauri.createFile(path);
      setFileTreeKey((k) => k + 1);
      await openFileByPath(path);
    } catch (error) {
      window.alert((error as { code?: string })?.code === 'file_exists'
        ? t('message.fileExists', { path }) : t('message.cannotCreateFile', { error: errorMessage(error) }));
    }
  }, [openFileByPath, t]);

  const openSingleFile = useCallback(async () => {
    try {
      const selected = await openDialog({
        multiple: true, title: t('dialog.openMarkdown'), defaultPath: rootPath || undefined,
        filters: [{ name: 'Markdown', extensions: markdownExtensions }],
      });
      if (selected) {
        for (const path of Array.isArray(selected) ? selected : [selected]) await openFileByPath(path);
      }
    } catch (error) {
      window.alert(t('message.cannotOpen', { error: errorMessage(error) }));
    }
  }, [rootPath, t, openFileByPath]);

  const chooseDirectory = useCallback(async () => {
    try {
      const selected = await openDialog({
        directory: true, multiple: false, title: t('dialog.chooseDir'), defaultPath: rootPath || undefined,
      });
      if (typeof selected !== 'string' || !selected) return false;
      setRootPath(selected);
      setSidebarTab('files');
      setShowSidebar(true);
      void updateSettings({ lastRootPath: selected });
      return true;
    } catch (error) {
      window.alert(t('message.cannotOpen', { error: errorMessage(error) }));
      return false;
    }
  }, [rootPath, t]);

  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f') return;
      e.preventDefault();
      if (e.repeat || document.querySelector('[role="dialog"]')) return;
      if (!rootPath && !await chooseDirectory()) return;
      setShowSidebar(true);
      setSidebarTab('search');
      window.setTimeout(() => searchPanelRef.current?.focus(), 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rootPath, chooseDirectory]);

  const openFind = useCallback(() => {
    if (!activeId) return;
    setFindOpen(true);
    document.querySelector<HTMLInputElement>('.findbar-input')?.select();
  }, [activeId]);

  const handleOutlineClick = (heading: Heading, index: number) => {
    if (!editor) return;
    let current = 0;
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name !== 'heading') return true;
      if (current++ === index && node.attrs.level === heading.level) {
        editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
      }
      return false;
    });
  };

  return (
    <div className="app-layout">
      <MenuBar
        editor={editor} activeId={activeId}
        onChooseDir={chooseDirectory} onOpenFile={openSingleFile} onAction={setAction}
        onSave={saveActive} onCloseTab={closeTab} onOpenFind={openFind}
        showSidebar={showSidebar} showOutline={showSidebar && sidebarTab === 'outline'}
        onToggleSidebar={() => setShowSidebar((v) => !v)}
        onToggleOutline={() => {
          setShowSidebar(true);
          setSidebarTab(showSidebar && sidebarTab === 'outline' ? 'files' : 'outline');
        }}
        spellcheckEnabled={spellcheckEnabled}
        onToggleSpell={() => {
          setSpellcheckEnabled(!spellcheckEnabled);
          void updateSettings({ spellcheckEnabled: !spellcheckEnabled });
        }}
        onCheckUpdate={() => setShowUpdater(true)}
        onOpenPrivacy={() => setShowPrivacy(true)}
      />
      <div className="main">
        {showSidebar && (
          <aside className="sidebar">
            <SidebarTabs
              key={fileTreeKey} active={sidebarTab} onChange={setSidebarTab}
              rootPath={rootPath} headings={headings} activeFilePath={active?.path ?? null} onChooseDir={chooseDirectory}
              onInsertAsset={(src, alt) => editor?.chain().focus().setImage({ src, alt }).run()}
              onOpen={openFileByPath} onCreate={createFile} onOutlineClick={handleOutlineClick}
              searchPanelRef={searchPanelRef} editor={editor} misspellings={misspellings}
            />
          </aside>
        )}
        <main className="editor-pane">
          {active ? (
            <>
              <TabsBar onClose={closeTab} onNew={() => setAction('new')} onFind={openFind} />
              <Toolbar editor={editor} onAction={setAction} />
              <FindBar editor={editor} open={findOpen} onClose={() => setFindOpen(false)} />
              <div className="editor-scroll" key={active.id}>
                <Editor
                key={active.id} value={active.content}
                onChange={(content) => {
                  useTabsStore.getState().updateContent(active.id, content);
                  schedule(active.id);
                }}
                onEditorReady={(instance) => setReady({ id: active.id, editor: instance })}
                currentFilePath={active.path} initialJump={active.initialJump}
                onJumpApplied={() => useTabsStore.getState().clearJump(active.id)}
                spellcheckEnabled={spellcheckEnabled} spellcheckLang={spellcheckLang}
                />
              </div>
              <StatusBar editor={editor} />
            </>
          ) : (
            <Welcome onNew={() => setAction('new')} onOpen={openSingleFile} onChooseDir={chooseDirectory} />
          )}
        </main>
      </div>
      {action && <DocumentDialogs action={action} directory={directory} editor={editor}
        onClose={() => setAction(null)} onCreate={createFile} />}
      <UpdaterPanel open={showUpdater} onClose={() => setShowUpdater(false)} />
      <PrivacyDialog
        open={showPrivacy}
        required={privacyRequired && telemetry.consent === 'unknown'}
        onClose={closePrivacy}
      />
    </div>
  );
}
