import { describe, it, expect, vi } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { ColumnSelection, computeColumnRanges } from './column-selection';
import { MultiCursor } from './multi-cursor';

function makeEditor(content: string) {
  return new Editor({
    extensions: [StarterKit, ColumnSelection],
    content,
  });
}

function findColumnPlugin(e: Editor) {
  for (const p of e.state.plugins) {
    const k = (p.spec as { key?: { key: string } }).key?.key;
    if (k && (k === 'columnSelection' || k.startsWith('columnSelection$'))) {
      return p;
    }
  }
  return undefined;
}

// jsdom 没有排版引擎。只模拟坐标和文档位置的双向映射，插件、事务、装饰均用真实实现。
function grid() {
  const editor = new Editor({
    extensions: [StarterKit, MultiCursor, ColumnSelection],
    content: '<p>abcde</p><p>ab</p><p>abcde</p>',
  });
  const rows = [
    { start: 1, length: 5 },
    { start: 8, length: 2 },
    { start: 12, length: 5 },
  ];
  vi.spyOn(editor.view, 'coordsAtPos').mockImplementation((pos) => {
    const row = rows.findIndex(({ start, length }) => pos >= start && pos <= start + length);
    const left = (pos - rows[row].start) * 10;
    return { left, right: left, top: row * 20, bottom: row * 20 + 18 };
  });
  vi.spyOn(editor.view, 'posAtCoords').mockImplementation(({ left, top }) => {
    const row = rows[Math.floor(top / 20)];
    return row
      ? { pos: row.start + Math.min(row.length, Math.round(left / 10)), inside: -1 }
      : null;
  });
  function mouse(type: string, x: number, y: number) {
    editor.view.dom.dispatchEvent(
      new MouseEvent(type, {
        clientX: x,
        clientY: y,
        altKey: true,
        buttons: type === 'mouseup' ? 0 : 1,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
  return { editor, mouse };
}

describe('ColumnSelection', () => {
  it('正反向拖选都按两条垂直边界取列，短行截断，重复采样只算一次', () => {
    const { editor } = grid();
    try {
      const expected = [
        { from: 2, to: 5 },
        { from: 9, to: 10 },
        { from: 13, to: 16 },
      ];
      expect(computeColumnRanges(editor.view, 2, 2, 16)).toEqual(expected);
      expect(computeColumnRanges(editor.view, 16, 16, 2)).toEqual(expected);
      expect(computeColumnRanges(editor.view, -1, 2, 16)).toEqual([]);
      expect(computeColumnRanges(editor.view, 2, 2, 99)).toEqual([]);
    } finally {
      editor.destroy();
    }
  });

  it('Alt 单击保留原始插入点，拖选改用矩形范围，松手后停止更新', () => {
    const { editor, mouse } = grid();
    try {
      editor.commands.setTextSelection(4);
      mouse('mousedown', 10, 9);
      expect(editor.state.selection.ranges.map((r) => r.$from.pos)).toEqual([2, 4]);
      mouse('mousemove', 40, 49);
      expect(editor.view.dom.querySelectorAll('.column-selection')).toHaveLength(3);
      mouse('mouseup', 40, 49);
      mouse('mousemove', 20, 29);
      editor.view.dom.dispatchEvent(
        new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: '字',
          bubbles: true,
          cancelable: true,
        }),
      );
      expect(editor.getHTML()).toBe('<p>a字e</p><p>a字</p><p>a字e</p>');
    } finally {
      editor.destroy();
    }
  });

  it('拖选状态只属于当前编辑器，移出编辑区后结束', () => {
    const first = grid();
    const second = grid();
    try {
      first.mouse('mousedown', 10, 9);
      second.mouse('mousemove', 40, 49);
      expect(second.editor.state.selection.ranges).toHaveLength(1);
      first.mouse('mouseleave', 10, 10);
      first.mouse('mousemove', 40, 49);
      expect(first.editor.state.selection.empty).toBe(true);
    } finally {
      first.editor.destroy();
      second.editor.destroy();
    }
  });

  it('拖回起点会取消矩形，不保留之前的替换范围', () => {
    const { editor, mouse } = grid();
    try {
      mouse('mousedown', 10, 9);
      mouse('mousemove', 40, 49);
      expect(editor.state.selection.ranges).toHaveLength(3);
      mouse('mousemove', 10, 9);
      mouse('mouseup', 10, 9);
      expect(editor.state.selection.ranges).toHaveLength(1);
      expect(editor.state.selection.empty).toBe(true);
      expect(editor.state.selection.from).toBe(2);
      expect(editor.view.dom.querySelector('.column-selection')).toBeNull();
    } finally {
      editor.destroy();
    }
  });

  it('extension registers without errors', () => {
    const e = makeEditor('<p>line1</p><p>line2</p><p>line3</p>');
    expect(findColumnPlugin(e)).toBeDefined();
    e.destroy();
  });

  it('keeps the single-range selection when nothing drags', () => {
    const e = makeEditor('<p>line1</p><p>line2</p><p>line3</p>');
    expect(e.state.selection.ranges.length).toBe(1);
    expect(e.state.selection.empty).toBe(true);
    e.destroy();
  });

  it('exposes handleDOMEvents for mousedown/mousemove/mouseup', () => {
    const e = makeEditor('<p>hello</p>');
    const plugin = findColumnPlugin(e);
    expect(plugin).toBeDefined();
    if (!plugin) return;
    const candidates: unknown[] = [
      (plugin.spec as { props?: { handleDOMEvents?: Record<string, unknown> } }).props
        ?.handleDOMEvents,
      (plugin as unknown as { props?: { handleDOMEvents?: Record<string, unknown> } }).props
        ?.handleDOMEvents,
    ];
    const handlers = candidates.find(
      (c): c is Record<string, unknown> =>
        !!c && typeof (c as Record<string, unknown>).mousedown === 'function',
    );
    expect(handlers).toBeDefined();
    expect(typeof handlers?.mousemove).toBe('function');
    expect(typeof handlers?.mouseup).toBe('function');
    e.destroy();
  });
});
