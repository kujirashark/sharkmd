import { describe, it, expect } from 'vitest';
import { Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { MultiCursor } from './multi-cursor';

function makeEditor(content: string) {
  return new Editor({
    extensions: [StarterKit, MultiCursor],
    content,
  });
}

function type(editor: Editor, text: string) {
  const { view } = editor;
  const { from, to } = editor.state.selection;
  const insert = () => view.state.tr.insertText(text, from, to);
  if (!view.someProp('handleTextInput', (handler) => handler(view, from, to, text, insert))) {
    view.dispatch(insert());
  }
}

/**
 * Read the per-editor PM state field. TipTap's editor.storage.multiCursor
 * is shared across editor instances when the same MultiCursor extension
 * object is reused, which leaks state between tests; the plugin's state
 * field is per-editor and safe.
 */
function ranges(e: Editor): Array<{ from: number; to: number }> {
  for (const plugin of e.state.plugins) {
    if ((plugin.spec as { key?: { key: string } }).key?.key === 'multiCursorRanges$') {
      return (plugin.getState(e.state) as { ranges: Array<{ from: number; to: number }> }).ranges;
    }
  }
  return [];
}

describe('MultiCursor', () => {
  it('Ctrl+D 跨段追加匹配，连续输入后每个光标都跟在新文字后面', () => {
    const e = makeEditor('<p>开头</p><p>foo foo</p><p>foo</p>');
    try {
      e.commands.setTextSelection({ from: 5, to: 8 });
      for (const shiftKey of [false, true]) {
        const key = new KeyboardEvent('keydown', {
          key: 'd',
          ctrlKey: true,
          shiftKey,
          bubbles: true,
          cancelable: true,
        });
        e.view.dom.dispatchEvent(key);
        expect(key.defaultPrevented).toBe(true);
      }
      expect(e.state.selection.ranges).toHaveLength(3);
      expect(e.state.selection.head).toBe(8);
      const restored = Selection.fromJSON(e.state.doc, e.state.selection.toJSON());
      expect(restored.eq(e.state.selection)).toBe(true);
      expect(restored.head).toBe(8);
      type(e, '新');
      type(e, '🦈');
      expect(e.getHTML()).toBe('<p>开头</p><p>新🦈 新🦈</p><p>新🦈</p>');
      expect(ranges(e)).toEqual([
        { from: 8, to: 8 },
        { from: 12, to: 12 },
        { from: 17, to: 17 },
      ]);
      e.commands.setTextSelection(1);
      type(e, '仅此处');
      expect(e.getHTML()).toBe('<p>仅此处开头</p><p>新🦈 新🦈</p><p>新🦈</p>');
      expect(ranges(e)).toEqual([]);
    } finally {
      e.destroy();
    }
  });

  it('相邻匹配可以分别替换，按 Esc 恢复单个光标', () => {
    const e = makeEditor('<p>abab ab</p>');
    try {
      e.commands.setTextSelection({ from: 1, to: 3 });
      expect(e.commands.selectNextOccurrence()).toBe(true);
      expect(ranges(e)).toEqual([
        { from: 1, to: 3 },
        { from: 3, to: 5 },
      ]);
      type(e, 'x');
      type(e, 'y');
      expect(e.getText()).toBe('xyxy ab');
      e.view.dom.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(e.state.selection.ranges).toHaveLength(1);
      type(e, '!');
      expect(e.getText()).toBe('xy!xy ab');
    } finally {
      e.destroy();
    }
  });

  it('跨加粗标记匹配单词，整组替换可一次撤销', () => {
    const e = makeEditor('<p>foo <strong>fo</strong>o</p>');
    try {
      e.commands.setTextSelection(2);
      expect(e.commands.selectNextOccurrence()).toBe(true);
      expect(e.commands.selectNextOccurrence()).toBe(true);
      expect(ranges(e)).toEqual([
        { from: 1, to: 4 },
        { from: 5, to: 8 },
      ]);
      type(e, '新词');
      expect(e.getText()).toBe('新词 新词');
      e.commands.undo();
      expect(e.getHTML()).toBe('<p>foo <strong>fo</strong>o</p>');
      expect(ranges(e)).toEqual([]);
    } finally {
      e.destroy();
    }
  });

  it('accumulates ranges on repeated selectNextOccurrence', () => {
    const e = makeEditor('<p>foo foo foo</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    e.commands.selectNextOccurrence();
    expect(ranges(e).length).toBe(2);
    e.commands.selectNextOccurrence();
    expect(ranges(e).length).toBe(3);
    e.destroy();
  });

  it('multi-range selection is reflected in state.selection.ranges', () => {
    const e = makeEditor('<p>foo foo foo</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    e.commands.selectNextOccurrence();
    expect(e.state.selection.ranges.length).toBe(2);
    e.destroy();
  });

  it('clearCursors collapses to a single range and empties ranges', () => {
    const e = makeEditor('<p>foo foo</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    e.commands.selectNextOccurrence();
    expect(ranges(e).length).toBe(2);
    e.commands.clearCursors();
    expect(ranges(e).length).toBe(0);
    expect(e.state.selection.ranges.length).toBe(1);
    expect(e.state.selection.empty).toBe(true);
    e.destroy();
  });

  it('dedupes overlapping/adjacent ranges', () => {
    const e = makeEditor('<p>hello world</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    e.commands.addCursor(3); // overlaps with [1,4)
    const r = ranges(e);
    expect(r.length).toBe(1);
    expect(r[0].from).toBe(1);
    expect(r[0].to).toBe(4);
    e.destroy();
  });

  it('respects MAX_RANGES limit', () => {
    const e = makeEditor('<p>' + 'a'.repeat(150) + '</p>');
    for (let i = 1; i <= 150; i++) {
      e.commands.addCursor(i);
    }
    expect(ranges(e).length).toBeLessThanOrEqual(100);
    e.destroy();
  });

  it('selectNextOccurrence with empty selection finds word at cursor', () => {
    const e = makeEditor('<p>hello world hello</p>');
    e.commands.setTextSelection({ from: 3, to: 3 });
    e.commands.selectNextOccurrence();
    const r = ranges(e);
    expect(r.length).toBe(1);
    expect(r[0].from).toBeGreaterThanOrEqual(1);
    e.destroy();
  });

  it('selectNextOccurrence returns false when no further match exists', () => {
    const e = makeEditor('<p>foo</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    const result = e.commands.selectNextOccurrence();
    expect(result).toBe(false);
    e.destroy();
  });

  it('addCursorAtSelection adds the current selection', () => {
    const e = makeEditor('<p>foo foo</p>');
    e.commands.setTextSelection({ from: 1, to: 4 });
    e.commands.addCursorAtSelection();
    const r = ranges(e);
    expect(r.length).toBe(1);
    expect(r[0].from).toBe(1);
    expect(r[0].to).toBe(4);
    e.destroy();
  });
});
