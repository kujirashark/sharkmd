import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import type { Editor as TiptapEditor, JSONContent } from '@tiptap/core';
import { searchPosition } from './search-position';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownInputRules } from './extensions/markdown-input-rules';
import { MarkdownPaste } from './extensions/markdown-paste';
import { MarkdownSource } from './extensions/markdown-source';
import { MarkdownKeymap } from './extensions/markdown-keymap';
import { MultiCursor } from './extensions/multi-cursor';
import { ColumnSelection } from './extensions/column-selection';
import { MathInline, MathDisplay } from './extensions/math-node';
import { CodeBlockWithMermaid } from './extensions/code-block-node';
import { SpellCheck, setSpellCheckEnabled } from './extensions/spell-check';
import type { SpellCheckStorage } from './extensions/spell-check';

export interface EditorProps {
  value: JSONContent;
  onChange: (json: JSONContent) => void;
  onEditorReady?: (editor: TiptapEditor) => void;
  /** Absolute path of the currently open .md file (for image paste → assets/). */
  currentFilePath?: string;
  /** 跨文件搜索的一次性跳转目标，使用 Markdown 源文件中从 1 开始的行号和码点列号。 */
  initialJump?: { line: number; col: number };
  onJumpApplied?: () => void;
  /**
   * Spell-check settings from the loaded Settings. SpellCheck is
   * always installed; the `enabled` flag controls whether the plugin
   * actually scans text (cheap when off — the Worker is never
   * constructed). lang defaults to 'en-US' when omitted.
   */
  spellcheckEnabled?: boolean;
  spellcheckLang?: 'en-US' | 'zh-CN';
}

const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

export function Editor({
  value,
  onChange,
  onEditorReady,
  currentFilePath,
  initialJump,
  onJumpApplied,
  spellcheckEnabled,
  spellcheckLang,
}: EditorProps) {
  const { t } = useTranslation();
  // Always initialize with an empty doc; sync real content via useEffect.
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      Link.configure({ openOnClick: false, autolink: false }),
      Image.configure({ inline: true, allowBase64: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      TaskList,
      TaskItem.configure({ nested: true }),
      MathInline,
      MathDisplay,
      CodeBlockWithMermaid,
      MarkdownInputRules,
      MarkdownSource,
      MarkdownPaste.configure({ currentFilePath: currentFilePath ?? '' }),
      MarkdownKeymap,
      MultiCursor,
      ColumnSelection,
      SpellCheck.configure({ enabled: !!spellcheckEnabled, lang: spellcheckLang ?? 'en-US' }),
    ],
    content: EMPTY_DOC,
    onUpdate: ({ editor }) => {
      // Record the value the editor JUST emitted so useEffect knows to
      // skip it (otherwise we'd setContent the same doc back, which resets
      // the cursor and discards in-progress edits like an Enter split).
      const json = editor.getJSON();
      lastEmittedRef.current = json;
      onChange(json);
    },
  });

  // Tracks the value the editor emitted via onUpdate. If the incoming
  // `value` prop matches this, it's our own emission — don't setContent
  // again, or we'd destroy the user's cursor and any in-progress split.
  const lastEmittedRef = useRef<JSONContent | null>(null);
  // Tracks the value we last applied via setContent (for external changes).
  const lastAppliedRef = useRef<JSONContent | null>(null);

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedRef.current) return; // our own update, skip
    if (value === lastAppliedRef.current) return; // already applied
    // Deep-equality guard: protects against a parent that re-creates the
    // wrapper object (React 18 strict-mode double-render, setState batching)
    // carrying the same doc. Without this, the second pass would call
    // setContent(value, false) and clobber any in-progress edit the user
    // just made (e.g. press Enter right after inserting a table).
    // Cheap for our doc sizes (< few KB).
    const current = editor.getJSON();
    if (
      current.type === value.type &&
      JSON.stringify(current.content ?? []) === JSON.stringify(value.content ?? [])
    ) {
      lastEmittedRef.current = value;
      lastAppliedRef.current = value;
      return;
    }
    lastAppliedRef.current = value;
    // 首次载入文件不应成为可撤销的编辑，否则 Ctrl+Z 可能直接清空文档。
    editor.chain().setMeta('addToHistory', false).setContent(value, false).run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  // Expose the editor instance to the parent (used by the toolbar).
  useEffect(() => {
    if (editor && onEditorReady) onEditorReady(editor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // 等待文档渲染后再移动光标，避免切换标签时使用上一个文档的位置。
  useEffect(() => {
    if (!editor || !initialJump) return;
    const id = window.setTimeout(() => {
      const pos = searchPosition(editor.state.doc, value, initialJump);
      if (pos !== null) {
        editor.commands.focus(pos);
        const node = editor.view.domAtPos(pos).node;
        const element = node instanceof Element ? node : node.parentElement;
        element?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }
      onJumpApplied?.();
    }, 0);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, initialJump, value]);

  // Push the current file path into the MarkdownPaste plugin's storage so
  // image-paste can decide where to save. Storage updates don't trigger a
  // editor rebuild.
  useEffect(() => {
    if (!editor) return;
    if (
      (editor.storage.markdownPaste as { currentFilePath?: string }).currentFilePath !==
      (currentFilePath ?? '')
    ) {
      (editor.storage.markdownPaste as { currentFilePath: string }).currentFilePath =
        currentFilePath ?? '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFilePath, editor]);

  // Push spell-check enabled/disabled into the plugin's storage. The
  // plugin itself stays installed (cheap when off) so toggling is
  // instant and doesn't rebuild the editor.
  useEffect(() => {
    if (!editor) return;
    const storage = editor.storage.spellCheck as SpellCheckStorage | undefined;
    if (!storage) return;
    if (storage.enabled !== !!spellcheckEnabled) {
      setSpellCheckEnabled(editor, !!spellcheckEnabled);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spellcheckEnabled, editor]);

  // Mirror the i18n placeholder onto the ProseMirror root as a data
  // attribute, which themes.css reads back via `attr(...)` to populate the
  // `::before` pseudo-element on an empty paragraph.
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom as HTMLElement;
    const text = t('editor.placeholder');
    if (dom.getAttribute('data-i18n-placeholder') !== text) {
      dom.setAttribute('data-i18n-placeholder', text);
    }
  }, [editor, t]);

  if (!editor) {
    return <div style={{ padding: 24, color: 'var(--muted)' }}>{t('editor.loading')}</div>;
  }
  return <EditorContent editor={editor} />;
}
