import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/core';
import {
  Bold, Code, Heading1, Heading2, Heading3, Image, Italic, Link2, List, ListChecks,
  ListOrdered, Minus, Quote, Redo2, SquareCode, Strikethrough, Table2, Undo2, type LucideIcon,
} from 'lucide-react';
import { useT } from '../i18n/use-translation';

interface ToolbarProps {
  editor: Editor | null;
  onAction: (action: 'link' | 'image') => void;
}

interface Tool {
  icon: LucideIcon;
  title: string;
  active?: boolean;
  disabled?: boolean;
  run: () => void;
}

export function Toolbar({ editor, onAction }: ToolbarProps) {
  const t = useT();
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!editor) return;
    const update = () => redraw((n) => n + 1);
    editor.on('transaction', update);
    return () => { editor.off('transaction', update); };
  }, [editor]);
  if (!editor || editor.isDestroyed) return <div className="toolbar" />;

  const chain = () => editor.chain().focus();
  const tools: (Tool | null)[] = [
    { icon: Undo2, title: 'menu.edit.undo', disabled: !editor.can().undo(), run: () => chain().undo().run() },
    { icon: Redo2, title: 'menu.edit.redo', disabled: !editor.can().redo(), run: () => chain().redo().run() },
    null,
    { icon: Heading1, title: 'toolbar.h1', active: editor.isActive('heading', { level: 1 }), run: () => chain().toggleHeading({ level: 1 }).run() },
    { icon: Heading2, title: 'toolbar.h2', active: editor.isActive('heading', { level: 2 }), run: () => chain().toggleHeading({ level: 2 }).run() },
    { icon: Heading3, title: 'toolbar.h3', active: editor.isActive('heading', { level: 3 }), run: () => chain().toggleHeading({ level: 3 }).run() },
    null,
    { icon: Bold, title: 'toolbar.bold', active: editor.isActive('bold'), run: () => chain().toggleBold().run() },
    { icon: Italic, title: 'toolbar.italic', active: editor.isActive('italic'), run: () => chain().toggleItalic().run() },
    { icon: Strikethrough, title: 'toolbar.strike', active: editor.isActive('strike'), run: () => chain().toggleStrike().run() },
    { icon: Code, title: 'toolbar.code', active: editor.isActive('code'), run: () => chain().toggleCode().run() },
    null,
    { icon: List, title: 'toolbar.ul', active: editor.isActive('bulletList'), run: () => chain().toggleBulletList().run() },
    { icon: ListOrdered, title: 'toolbar.ol', active: editor.isActive('orderedList'), run: () => chain().toggleOrderedList().run() },
    { icon: ListChecks, title: 'toolbar.task', active: editor.isActive('taskList'), run: () => chain().toggleTaskList().run() },
    { icon: Quote, title: 'toolbar.quote', active: editor.isActive('blockquote'), run: () => chain().toggleBlockquote().run() },
    null,
    { icon: Link2, title: 'toolbar.link', active: editor.isActive('link'), run: () => onAction('link') },
    { icon: Image, title: 'toolbar.image', run: () => onAction('image') },
    { icon: Table2, title: 'toolbar.table', run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
    { icon: SquareCode, title: 'toolbar.codeblock', active: editor.isActive('codeBlock'), run: () => chain().toggleCodeBlock().run() },
    { icon: Minus, title: 'toolbar.hr', run: () => chain().setHorizontalRule().run() },
  ];

  return (
    <div className="toolbar" role="toolbar" aria-label={t('menu.format.label')}>
      {tools.map((tool, index) => tool ? (
        <button className="icon-button" key={tool.title} title={t(tool.title)} aria-label={t(tool.title)}
          disabled={tool.disabled} aria-pressed={tool.active} onMouseDown={(e) => e.preventDefault()} onClick={tool.run}>
          <tool.icon />
        </button>
      ) : <span key={index} className="sep" />)}
    </div>
  );
}
