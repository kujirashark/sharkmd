import { Editor } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import Link from '@tiptap/extension-link';
import { Slice } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tauri } from '../../tauri/client';
import { MarkdownInputRules } from './markdown-input-rules';
import { MarkdownKeymap } from './markdown-keymap';
import { MarkdownPaste } from './markdown-paste';
import { MarkdownSource } from './markdown-source';

let editor: Editor;

beforeEach(() => {
  editor = new Editor({
    extensions: [
      StarterKit,
      Link.configure({ autolink: false }),
      Image.configure({ inline: true }),
      MarkdownInputRules,
      MarkdownSource,
      MarkdownPaste.configure({ currentFilePath: '/notes/demo.md' }),
      MarkdownKeymap,
    ],
    // 隔离同名的 StarterKit 规则，确保实际执行项目的输入处理器。
    enableInputRules: [MarkdownInputRules],
  });
});

afterEach(() => {
  editor.destroy();
  vi.restoreAllMocks();
});

function type(text: string) {
  const { view } = editor;
  for (const char of text) {
    const { from, to } = view.state.selection;
    const insert = () => view.state.tr.insertText(char, from, to);
    const handled = view.someProp('handleTextInput', (handler) =>
      handler(view, from, to, char, insert),
    );
    if (!handled) view.dispatch(insert());
  }
}

function paste(text: string, image?: File) {
  const event = new Event('paste', { cancelable: true });
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) => (type === 'text/plain' ? text : ''),
      items: image ? [{ type: image.type, getAsFile: () => image }] : [],
    },
  });
  editor.view.someProp('handlePaste', (handler) =>
    handler(editor.view, event as ClipboardEvent, Slice.empty),
  );
  return event.defaultPrevented;
}

describe('Markdown 输入与粘贴', () => {
  it.each([
    ['**重点**', '重点', 'bold'],
    ['*重点*', '重点', 'italic'],
    ['_重点_', '重点', 'italic'],
    ['~~旧稿~~', '旧稿', 'strike'],
    ['`id`', 'id', 'code'],
    ['[资料](https://example.org)', '资料', 'link'],
  ])('逐字键入 %s 时只转换标记内的文字', (source, text, mark) => {
    type(`前文 ${source}`);
    const paragraph = editor.state.doc.firstChild!;
    expect(paragraph.textContent).toBe(`前文 ${text}`);
    expect(paragraph.firstChild?.marks).toHaveLength(0);
    expect(paragraph.lastChild?.marks[0].type.name).toBe(mark);
    if (mark === 'link')
      expect(paragraph.lastChild?.marks[0].attrs.href).toBe('https://example.org');
  });

  it.each([
    ['### ', 'heading'],
    ['- ', 'bulletList'],
    ['1. ', 'orderedList'],
    ['> ', 'blockquote'],
    ['```', 'codeBlock'],
    ['---', 'horizontalRule'],
  ])('行首键入 %s 转换块并去掉前缀', (source, block) => {
    type(source);
    const first = editor.state.doc.firstChild!;
    expect(first.type.name).toBe(block);
    expect(first.textContent).toBe('');
    if (block === 'heading') expect(first.attrs.level).toBe(3);
  });

  it('快捷键只给选区添加加粗、斜体，引用作用于整段', () => {
    type('前文正文');
    editor.commands.setTextSelection({ from: 3, to: 5 });
    for (const key of ['b', 'i', '>']) {
      const event = new KeyboardEvent('keydown', {
        key,
        ctrlKey: true,
        shiftKey: key === '>',
        cancelable: true,
        bubbles: true,
      });
      editor.view.dom.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    expect(editor.getHTML()).toBe(
      '<blockquote><p>前文<strong><em>正文</em></strong></p></blockquote>',
    );
  });

  it('粘贴行内格式替换选区，块级 Markdown 按结构插入', () => {
    type('前旧后');
    editor.commands.setTextSelection({ from: 2, to: 3 });
    expect(paste('**新**')).toBe(true);
    expect(editor.getHTML()).toBe('<p>前<strong>新</strong>后</p>');
    editor.commands.selectAll();
    expect(paste('## 计划\n\n- 待办')).toBe(true);
    expect(editor.getHTML()).toBe('<h2>计划</h2><ul><li><p>待办</p></li></ul>');
  });

  it('普通文本和代码块内粘贴交给编辑器原生处理', () => {
    expect(paste('普通文本')).toBe(false);
    editor.commands.setCodeBlock();
    expect(paste('**保留符号**')).toBe(false);
    expect(editor.getText()).toBe('');
  });

  it('剪贴板含图片和文本时优先保存图片，插入相对路径', async () => {
    const save = vi.spyOn(tauri, 'saveAsset').mockResolvedValue('assets/demo.png');
    const image = new File([new Uint8Array([1, 2])], 'demo.png', { type: 'image/png' });
    expect(paste('# 不插入', image)).toBe(true);
    await vi.waitFor(() => expect(editor.getHTML()).toContain('src="assets/demo.png"'));
    expect(save).toHaveBeenCalledWith('/notes', 'demo.png', new Uint8Array([1, 2]));
    expect(editor.getHTML()).not.toContain('不插入');
  });
});
