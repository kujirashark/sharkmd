import { Extension } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, Selection, SelectionRange, TextSelection } from '@tiptap/pm/state';
import type { EditorState, Transaction } from '@tiptap/pm/state';
import type { Mappable } from '@tiptap/pm/transform';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { syncTextSelection } from './markdown-keymap';

export interface CursorRange {
  from: number;
  to: number;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    addCursor: { addCursor: (pos: number) => ReturnType };
    addCursorAtSelection: { addCursorAtSelection: () => ReturnType };
    selectNextOccurrence: { selectNextOccurrence: () => ReturnType };
    clearCursors: { clearCursors: () => ReturnType };
  }
}

const MAX_RANGES = 100;
interface MultiCursorField {
  ranges: CursorRange[];
}
const fieldKey = new PluginKey<MultiCursorField>('multiCursorRanges');

// 浏览器只能显示一段原生选区。其余范围交由装饰绘制，避免把匹配之间的正文一并选中。
class MultiTextSelection extends TextSelection {
  constructor(ranges: readonly SelectionRange[]) {
    super(ranges[0].$from, ranges[0].$to);
    this.ranges = ranges;
  }

  eq(other: Selection): boolean {
    return (
      other instanceof MultiTextSelection &&
      this.ranges.length === other.ranges.length &&
      this.ranges.every(
        (r, i) =>
          r.$from.pos === other.ranges[i].$from.pos && r.$to.pos === other.ranges[i].$to.pos,
      )
    );
  }

  map(doc: PMNode, mapping: Mappable): Selection {
    const mapped = this.ranges.map(
      ({ $from, $to }) =>
        new SelectionRange(doc.resolve(mapping.map($from.pos)), doc.resolve(mapping.map($to.pos))),
    );
    if (mapped.some((r) => !r.$from.parent.inlineContent || !r.$to.parent.inlineContent)) {
      return super.map(doc, mapping);
    }
    return new MultiTextSelection(mapped);
  }

  toJSON() {
    return {
      type: 'multiText',
      ranges: this.ranges.map((r) => ({ anchor: r.$from.pos, head: r.$to.pos })),
    };
  }

  static fromJSON(doc: PMNode, json: { ranges: Array<{ anchor: number; head: number }> }) {
    return new MultiTextSelection(
      json.ranges.map((r) => new SelectionRange(doc.resolve(r.anchor), doc.resolve(r.head))),
    );
  }
}

Selection.jsonID('multiText', MultiTextSelection);

// 只合并重叠区间和重复的光标。相邻的两次命中必须能分别替换。
export function setCursorRanges(tr: Transaction, ranges: CursorRange[]): boolean {
  const merged: CursorRange[] = [];
  for (const r of [...ranges].sort((a, b) => a.from - b.from || b.to - a.to)) {
    const last = merged.at(-1);
    if (last && (r.from < last.to || (r.from === last.to && r.from === r.to))) {
      last.to = Math.max(last.to, r.to);
    } else {
      if (merged.length === MAX_RANGES) break;
      merged.push({ ...r });
    }
  }
  if (!merged.length) return false;
  const resolved = merged.map(
    ({ from, to }) => new SelectionRange(tr.doc.resolve(from), tr.doc.resolve(to)),
  );
  // 选取新的编辑范围时切断上一组输入，防止撤销多光标替换时连带删去刚写好的正文。
  if (!tr.docChanged) closeHistory(tr);
  tr.setSelection(new MultiTextSelection(resolved));
  return true;
}

function readRanges(state: EditorState): CursorRange[] {
  const stored = fieldKey.getState(state)?.ranges;
  if (stored?.length) return stored;
  const { from, to, empty } = state.selection;
  return empty ? [] : [{ from, to }];
}

function nextMatch(state: EditorState, ranges: CursorRange[]): CursorRange | null {
  const { selection, doc } = state;
  const last = ranges.at(-1);
  if (!last || last.from === last.to) {
    const { $from } = selection;
    const text = $from.parent.textBetween(0, $from.parent.content.size, '', '\uFFFC');
    let start = $from.parentOffset;
    let end = start;
    while (start > 0 && /[\w一-龥]/.test(text[start - 1])) start--;
    while (end < text.length && /[\w一-龥]/.test(text[end])) end++;
    return start === end ? null : { from: $from.start() + start, to: $from.start() + end };
  }

  // 文档位置含段落边界和行内原子节点。按每个文本块的实际起点查找，允许跨加粗等标记。
  const needle = doc.textBetween(last.from, last.to, '\n', '\uFFFC');
  if (!needle || needle.includes('\uFFFC')) return null;
  let found: CursorRange | null = null;
  doc.nodesBetween(last.to, doc.content.size, (node, pos) => {
    if (found) return false;
    if (!node.isTextblock) return true;
    const text = node.textBetween(0, node.content.size, '', '\uFFFC');
    const offset = text.indexOf(needle, Math.max(0, last.to - pos - 1));
    if (offset >= 0) {
      const from = pos + 1 + offset;
      found = { from, to: from + needle.length };
    }
    return false;
  });
  return found;
}

function insertAtCursors(view: EditorView, text: string): boolean {
  const ranges = fieldKey.getState(view.state)?.ranges;
  if (!ranges || ranges.length < 2) return false;
  const tr = view.state.tr;
  // 从后往前写入，再通过整个事务映射每个替换区间的末端，兼容变长替换与连续输入。
  for (let i = ranges.length - 1; i >= 0; i--) {
    tr.insertText(text, ranges[i].from, ranges[i].to);
  }
  setCursorRanges(
    tr,
    ranges.map(({ to }) => {
      const pos = tr.mapping.map(to);
      return { from: pos, to: pos };
    }),
  );
  view.dispatch(tr);
  return true;
}

function secondaryCaret(view: EditorView) {
  const caret = view.dom.ownerDocument.createElement('span');
  caret.className = 'multi-cursor-caret';
  caret.setAttribute('aria-hidden', 'true');
  // 光标不占排版宽度，避免它影响后续的鼠标命中位置。
  caret.style.cssText =
    'border-inline-start: 1px solid var(--accent); margin-inline-end: -1px; pointer-events: none';
  return caret;
}

export const MultiCursor = Extension.create({
  name: 'multiCursor',

  addCommands() {
    return {
      addCursor:
        (pos) =>
        ({ state, tr }) =>
          setCursorRanges(tr, [...readRanges(state), { from: pos, to: pos }]),
      addCursorAtSelection:
        () =>
        ({ state, tr }) => {
          const { from, to } = state.selection;
          return setCursorRanges(tr, [...readRanges(state), { from, to }]);
        },
      selectNextOccurrence:
        () =>
        ({ state, tr }) => {
          if (!(state.selection instanceof TextSelection)) return false;
          const ranges = readRanges(state);
          if (ranges.length >= MAX_RANGES) return false;
          const match = nextMatch(state, ranges);
          return !!match && setCursorRanges(tr, [...ranges, match]);
        },
      clearCursors:
        () =>
        ({ state, tr }) => {
          closeHistory(tr).setSelection(TextSelection.create(tr.doc, state.selection.from));
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin<MultiCursorField>({
        key: fieldKey,
        state: {
          init: () => ({ ranges: [] }),
          // 只从当前编辑器的多光标选区派生位置，普通点击、方向键和撤销都会清空旧范围。
          apply(tr, prev) {
            if (!tr.selectionSet && !tr.docChanged) return prev;
            return {
              ranges:
                tr.selection instanceof MultiTextSelection
                  ? tr.selection.ranges.map((r) => ({ from: r.$from.pos, to: r.$to.pos }))
                  : [],
            };
          },
        },
        props: {
          decorations(state) {
            const ranges = fieldKey.getState(state)?.ranges;
            if (!ranges || ranges.length < 2) return DecorationSet.empty;
            const marks: Decoration[] = [];
            ranges.forEach(({ from, to }, index) => {
              if (from !== to)
                marks.push(Decoration.inline(from, to, { class: 'column-selection' }));
              else if (index > 0)
                marks.push(Decoration.widget(from, secondaryCaret, { key: 'caret' }));
            });
            return DecorationSet.create(state.doc, marks);
          },
          handleDOMEvents: {
            mousedown(view, event) {
              if (!event.altKey || event.button !== 0) return false;
              const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
              if (!hit || !view.state.doc.resolve(hit.pos).parent.inlineContent) return false;
              // 普通单击后紧接着 Alt 单击时，第一处光标可能仍只在原生选区中。
              syncTextSelection(editor);
              const { selection, tr } = view.state;
              if (!(selection instanceof TextSelection)) return false;
              const ranges = readRanges(view.state);
              if (!ranges.length) ranges.push({ from: selection.from, to: selection.to });
              setCursorRanges(tr, [...ranges, { from: hit.pos, to: hit.pos }]);
              view.dispatch(tr);
              event.preventDefault();
              view.focus();
              return true;
            },
            beforeinput(view, event) {
              if (
                event.inputType !== 'insertText' ||
                !event.data ||
                event.isComposing ||
                !event.cancelable
              )
                return false;
              if (!insertAtCursors(view, event.data)) return false;
              event.preventDefault();
              return true;
            },
          },
          handleTextInput: (view, _from, _to, text) => insertAtCursors(view, text),
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    const selectNext = () => {
      syncTextSelection(this.editor);
      return this.editor.commands.selectNextOccurrence();
    };
    return {
      'Mod-d': selectNext,
      'Mod-Shift-d': selectNext,
      Escape: () =>
        this.editor.state.selection instanceof MultiTextSelection &&
        this.editor.commands.clearCursors(),
    };
  },
});
