import { useEffect, useState } from 'react';
import { Keyboard, Moon, PanelLeft, Sun } from 'lucide-react';
import type { Editor } from '@tiptap/core';
import { save as saveDialog } from '@tauri-apps/plugin-dialog';
import { useTranslation } from 'react-i18next';
import { tauri, updateSettings } from '../tauri/client';
import { Modal } from '../components/Modal';
import type { DocumentAction } from './DocumentDialogs';
import { Brand } from './Welcome';
import { useThemeStore } from '../theme/store';
import { useTabsStore } from '../tabs/store';
import { exportToHTML, exportToPDF } from '../export/export-html';
import { exportToDocx, blobToUint8Array } from '../export/export-docx';
import i18n from '../i18n';

export interface MenuBarProps {
  editor: Editor | null;
  onChooseDir: () => void;
  onOpenFile: () => void;
  onAction: (action: DocumentAction) => void;
  onSave: () => void;
  onCloseTab: (id: string) => void;
  activeId: string | null;
  // Show/hide side panels
  showSidebar: boolean;
  showOutline: boolean;
  onToggleSidebar: () => void;
  onToggleOutline: () => void;
  onOpenFind: () => void;
  // Spell-check toggle (view menu). Mirrors the `✓ ` prefix pattern used
  // for sidebar / outline / theme entries.
  spellcheckEnabled: boolean;
  onToggleSpell: () => void;
  // Open the UpdaterPanel dialog (Help → Check for Updates…).
  onCheckUpdate: () => void;
  onOpenPrivacy?: () => void;
}

interface MenuItem {
  /** Stable identifier — used as React key. Must be globally unique so that
   *  switching language doesn't force React to remount every menu item. */
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  run?: () => void;
  separator?: boolean;
}

interface MenuDef {
  id: string;
  label: string;
  items: MenuItem[];
}

export function MenuBar({
  editor, onChooseDir, onOpenFile, activeId, onAction, onSave, onCloseTab,
  showSidebar, showOutline, onToggleSidebar, onToggleOutline, onOpenFind,
  spellcheckEnabled, onToggleSpell, onCheckUpdate, onOpenPrivacy,
}: MenuBarProps) {
  const { t } = useTranslation();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [help, setHelp] = useState<'shortcuts' | 'about' | null>(null);
  const setTheme = useThemeStore((s) => s.setTheme);
  const themeName = useThemeStore((s) => s.theme);
  const title = useTabsStore((s) => s.tabs.find((tab) => tab.id === activeId)?.title);
  const activePath = useTabsStore((s) => s.tabs.find((tab) => tab.id === activeId)?.path);
  const baseName = title?.replace(/\.(?:md|markdown|mdown|mkd|mdx)$/i, '') || 'untitled';
  const nextTheme = themeName === 'dark' ? 'light' : 'dark';
  const ThemeIcon = nextTheme === 'dark' ? Moon : Sun;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
      if (e.defaultPrevented || e.isComposing || e.altKey || !(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (e.shiftKey && key !== 'o') return;
      if (!['n', 'o', 's', 'w', 'f', 'k', '0', '1', '2', '3'].includes(key)) return;
      if (['k', '0', '1', '2', '3'].includes(key) && !editor?.isFocused) return;
      e.preventDefault();
      if (e.repeat || document.querySelector('[role="dialog"]')) return;
      setOpenMenu(null);
      if (key === 'n') onAction('new');
      if (key === 'o') e.shiftKey ? onChooseDir() : onOpenFile();
      if (key === 'k') onAction('link');
      if (key === '0') editor?.commands.setParagraph();
      if (key === '1' || key === '2' || key === '3') editor?.commands.toggleHeading({ level: Number(key) as 1 | 2 | 3 });
      if (key === 's') onSave();
      if (key === 'w' && activeId) onCloseTab(activeId);
      if (key === 'f') onOpenFind();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeId, editor, onAction, onChooseDir, onCloseTab, onOpenFile, onOpenFind, onSave]);

  const run = (fn?: () => void) => {
    setOpenMenu(null);
    if (fn) fn();
  };

  // Switch the UI language and persist via settings. Errors are swallowed:
  // language switch must not crash the app even if the disk write fails.
  const switchLang = async (lng: string) => {
    try {
      await i18n.changeLanguage(lng);
    } catch {
      // ignore — i18next itself never rejects
    }
    await updateSettings({ language: lng });
  };

  const switchTheme = (theme: 'light' | 'dark') => {
    setTheme(theme);
    void updateSettings({ theme });
  };

  const menus: MenuDef[] = [
    {
      id: 'file',
      label: t('menu.file.label'),
      items: [
        { id: 'file-new', label: t('menu.file.new'), shortcut: 'Ctrl+N', run: () => onAction('new') },
        { id: 'file-choose-dir', label: t('menu.file.chooseDir'), shortcut: 'Ctrl+Shift+O', run: onChooseDir },
        { id: 'file-open', label: t('menu.file.openFile'), shortcut: 'Ctrl+O', run: onOpenFile },
        { id: 'file-sep-1', separator: true, label: '' },
        { id: 'file-save', label: t('menu.file.save'), shortcut: 'Ctrl+S', disabled: !activeId, run: onSave },
        { id: 'file-sep-2', separator: true, label: '' },
        { id: 'file-export-html', label: t('menu.file.exportHtml'), disabled: !editor, run: async () => {
          if (!editor) return;
          const theme = useThemeStore.getState().theme === 'dark' ? 'github-dark' : 'github-light';
          try {
            const html = await exportToHTML(editor.getJSON(), { title: baseName, theme });
            const dest = await saveDialog({
              title: t('dialog.exportHtml'),
              defaultPath: baseName + '.html',
              filters: [{ name: 'HTML', extensions: ['html'] }],
            });
            if (typeof dest === 'string' && dest) {
              await tauri.saveFile(dest, html);
              window.alert(t('message.exportedTo', { dest }));
            }
          } catch (e) {
            window.alert(t('message.exportFailure', { error: String(e) }));
          }
        } },
        { id: 'file-export-pdf', label: t('menu.file.exportPdf'), disabled: !editor, run: async () => {
          if (!editor) return;
          const theme = useThemeStore.getState().theme === 'dark' ? 'github-dark' : 'github-light';
          try {
            const doc = editor.getJSON();
            const dest = await saveDialog({
              title: t('dialog.exportPdf'),
              defaultPath: baseName + '.pdf',
              filters: [{ name: 'PDF', extensions: ['pdf'] }],
            });
            if (!dest) return;
            await exportToPDF(doc, { title: baseName, theme, basePath: activePath }, dest);
            window.alert(t('message.exportedTo', { dest }));
          } catch (e) {
            window.alert(t('message.exportPdfFailure', { error: String(e) }));
          }
        } },
        { id: 'file-export-docx', label: t('menu.file.exportDocx'), disabled: !editor, run: async () => {
          if (!editor) return;
          const theme = useThemeStore.getState().theme === 'dark' ? 'github-dark' : 'github-light';
          try {
            const blob = await exportToDocx(editor.getJSON(), { title: baseName, theme, basePath: activePath });
            const dest = await saveDialog({
              title: t('dialog.exportDocx'),
              defaultPath: baseName + '.docx',
              filters: [{ name: 'Word Document', extensions: ['docx'] }],
            });
            if (typeof dest === 'string' && dest) {
              const bytes = await blobToUint8Array(blob);
              await tauri.saveBinaryFile(dest, bytes);
              window.alert(t('message.exportedToWithHint', { dest }));
            }
          } catch (e) {
            window.alert(t('message.exportDocxFailure', { error: String(e) }));
          }
        } },
        { id: 'file-close-tab', label: t('menu.file.closeTab'), shortcut: 'Ctrl+W', disabled: !activeId, run: () => { if (activeId) onCloseTab(activeId); } },
      ],
    },
    {
      id: 'edit',
      label: t('menu.edit.label'),
      items: [
        { id: 'edit-undo', label: t('menu.edit.undo'), shortcut: 'Ctrl+Z', disabled: !editor, run: () => editor?.chain().focus().undo().run() },
        { id: 'edit-redo', label: t('menu.edit.redo'), shortcut: 'Ctrl+Y', disabled: !editor, run: () => editor?.chain().focus().redo().run() },
        { id: 'edit-sep', separator: true, label: '' },
        { id: 'edit-find', label: t('menu.edit.find'), shortcut: 'Ctrl+F', run: () => onOpenFind() },
      ],
    },
    {
      id: 'paragraph',
      label: t('menu.paragraph.label'),
      items: [
        { id: 'paragraph-h1', label: t('menu.paragraph.h1'), shortcut: 'Ctrl+1', disabled: !editor, run: () => editor?.chain().focus().toggleHeading({ level: 1 }).run() },
        { id: 'paragraph-h2', label: t('menu.paragraph.h2'), shortcut: 'Ctrl+2', disabled: !editor, run: () => editor?.chain().focus().toggleHeading({ level: 2 }).run() },
        { id: 'paragraph-h3', label: t('menu.paragraph.h3'), shortcut: 'Ctrl+3', disabled: !editor, run: () => editor?.chain().focus().toggleHeading({ level: 3 }).run() },
        { id: 'paragraph-p', label: t('menu.paragraph.paragraph'), shortcut: 'Ctrl+0', disabled: !editor, run: () => editor?.chain().focus().setParagraph().run() },
        { id: 'paragraph-sep-1', separator: true, label: '' },
        { id: 'paragraph-ul', label: t('menu.paragraph.ul'), disabled: !editor, run: () => editor?.chain().focus().toggleBulletList().run() },
        { id: 'paragraph-ol', label: t('menu.paragraph.ol'), disabled: !editor, run: () => editor?.chain().focus().toggleOrderedList().run() },
        { id: 'paragraph-quote', label: t('menu.paragraph.quote'), disabled: !editor, run: () => editor?.chain().focus().toggleBlockquote().run() },
        { id: 'paragraph-codeblock', label: t('menu.paragraph.codeblock'), disabled: !editor, run: () => editor?.chain().focus().toggleCodeBlock().run() },
        { id: 'paragraph-hr', label: t('menu.paragraph.hr'), disabled: !editor, run: () => editor?.chain().focus().setHorizontalRule().run() },
      ],
    },
    {
      id: 'format',
      label: t('menu.format.label'),
      items: [
        { id: 'format-bold', label: t('menu.format.bold'), shortcut: 'Ctrl+B', disabled: !editor, run: () => editor?.chain().focus().toggleBold().run() },
        { id: 'format-italic', label: t('menu.format.italic'), shortcut: 'Ctrl+I', disabled: !editor, run: () => editor?.chain().focus().toggleItalic().run() },
        { id: 'format-strike', label: t('menu.format.strike'), disabled: !editor, run: () => editor?.chain().focus().toggleStrike().run() },
        { id: 'format-code', label: t('menu.format.inlineCode'), shortcut: 'Ctrl+`', disabled: !editor, run: () => editor?.chain().focus().toggleCode().run() },
        { id: 'format-sep-1', separator: true, label: '' },
        { id: 'format-link', label: t('menu.format.link'), shortcut: 'Ctrl+K', disabled: !editor, run: () => {
          if (!editor) return;
          onAction('link');
        } },
        { id: 'format-image', label: t('menu.format.image'), disabled: !editor, run: () => {
          if (!editor) return;
          onAction('image');
        } },
        { id: 'format-table', label: t('menu.format.table'), disabled: !editor, run: () => {
          if (!editor) return;
          editor.commands.focus();
          editor.chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
        } },
      ],
    },
    {
      id: 'view',
      label: t('menu.view.label'),
      items: [
        { id: 'view-sidebar', label: (showSidebar ? '✓ ' : '') + t('menu.view.sidebar'), run: onToggleSidebar },
        { id: 'view-outline', label: (showOutline ? '✓ ' : '') + t('menu.view.outline'), run: onToggleOutline },
        { id: 'view-sep', separator: true, label: '' },
        { id: 'view-find', label: t('menu.view.find'), shortcut: 'Ctrl+F', run: () => onOpenFind() },
        { id: 'view-spellcheck', label: (spellcheckEnabled ? '✓ ' : '') + t('menu.view.spellCheck'), run: onToggleSpell },
      ],
    },
    {
      id: 'theme',
      label: t('menu.theme.label'),
      items: [
        { id: 'theme-light', label: (themeName === 'light' ? '✓ ' : '') + t('menu.theme.light'), run: () => switchTheme('light') },
        { id: 'theme-dark', label: (themeName === 'dark' ? '✓ ' : '') + t('menu.theme.dark'), run: () => switchTheme('dark') },
      ],
    },
    {
      id: 'language',
      label: t('menu.language.label'),
      items: [
        { id: 'lang-zh', label: (i18n.language === 'zh-CN' ? '✓ ' : '') + t('menu.language.zh'), run: () => switchLang('zh-CN') },
        { id: 'lang-en', label: (i18n.language === 'en-US' ? '✓ ' : '') + t('menu.language.en'), run: () => switchLang('en-US') },
      ],
    },
    {
      id: 'help',
      label: t('menu.help.label'),
      items: [
        { id: 'help-check-update', label: t('menu.help.checkUpdate'), run: () => onCheckUpdate() },
        { id: 'help-sep', separator: true, label: '' },
        { id: 'help-about', label: t('menu.help.about'), run: () => setHelp('about') },
        { id: 'help-privacy', label: t('menu.help.privacy'), run: () => onOpenPrivacy?.() },
        { id: 'help-shortcuts', label: t('menu.help.shortcuts'), run: () => setHelp('shortcuts') },
      ],
    },
  ];

  return (
    <div className="menubar" role="menubar">
      <Brand />
      {menus.map((m) => (
        <div key={m.id} className="menu-item-wrap"
             onMouseEnter={() => { if (openMenu) setOpenMenu(m.id); }}>
          <button
            className={`menu-trigger ${openMenu === m.id ? 'active' : ''}`}
            aria-expanded={openMenu === m.id} aria-haspopup="menu"
            onClick={() => setOpenMenu(openMenu === m.id ? null : m.id)}
          >
            {m.label}
          </button>
          {openMenu === m.id && (
            <div className="menu-dropdown" role="menu">
              {m.items.map((it) => it.separator ? (
                <div key={it.id} className="menu-separator" />
              ) : (
                <button
                  key={it.id}
                  className="menu-dropdown-item"
                  disabled={it.disabled}
                  onClick={() => run(it.run)}
                >
                  <span>{it.label}</span>
                  {it.shortcut && <span className="menu-shortcut">{it.shortcut}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="header-actions">
        <button className="icon-button" title={t('menu.view.sidebar')} aria-pressed={showSidebar} onClick={onToggleSidebar}>
          <PanelLeft />
        </button>
        <button className="icon-button" title={t('menu.help.shortcuts')} onClick={() => setHelp('shortcuts')}>
          <Keyboard />
        </button>
        <button className="icon-button" title={t(`theme.${nextTheme}`)} onClick={() => switchTheme(nextTheme)}>
          <ThemeIcon />
        </button>
      </div>
      {openMenu && (
        <div className="menu-scrim" onClick={() => setOpenMenu(null)} />
      )}
      {help && <Modal open title={t(`menu.help.${help}`)} onClose={() => setHelp(null)}>
        {help === 'about' ? <div className="about">
          <Brand />
          <p>{t('welcome.subtitle')}</p>
          <p>{t('menu.help.aboutAuthor')}</p>
          <small>v{typeof __APP_VERSION__ === 'undefined' ? 'dev' : __APP_VERSION__} · Tauri 2 · MIT License</small>
          {onOpenPrivacy && <button className="text-button about-privacy" onClick={() => { setHelp(null); onOpenPrivacy(); }}>
            {t('menu.help.privacy')}
          </button>}
        </div> : <div className="shortcuts">
          {t('menu.shortcutsBody').split('\n').map((row) => {
            const [keys, label] = row.split(' = ');
            return <div key={keys}><span>{label}</span><kbd>{keys.trim()}</kbd></div>;
          })}
          <button className="text-button" onClick={() => setHelp(null)}>{t('find.close')}</button>
        </div>}
      </Modal>}
    </div>
  );
}
