import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { describe, expect, it } from 'vitest';
import { MarkdownKeymap } from './markdown-keymap';

describe('链接快捷键', () => {
  it.each([
    [0, 5],
    [5, 0],
    [2, 2],
  ])('浏览器选区 %i → %i 尚未同步时，菜单仍能读到最新位置', (anchor, head) => {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const editor = new Editor({
      element,
      extensions: [StarterKit, MarkdownKeymap],
      content: '<p>Hello world</p>',
    });
    try {
      editor.commands.setTextSelection(12);
      editor.view.focus();
      const text = element.querySelector('p')!.firstChild!;
      // 原生方向键已经改变选区，下一帧的 selectionchange 尚未送达。
      document.getSelection()!.setBaseAndExtent(text, anchor, text, head);
      expect(editor.state.selection.anchor).toBe(12);
      const event = new KeyboardEvent('keydown', {
        key: 'k',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      editor.view.dom.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      expect(editor.state.selection.anchor).toBe(anchor + 1);
      expect(editor.state.selection.head).toBe(head + 1);
      expect(editor.getText()).toBe('Hello world');
    } finally {
      editor.destroy();
      element.remove();
    }
  });
});
