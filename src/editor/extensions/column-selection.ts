import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { setCursorRanges, type CursorRange } from './multi-cursor';

export const ColumnSelection = Extension.create({
  name: 'columnSelection',
  // 先记录拖选起点，再让多光标插件处理同一个 Alt 单击。
  priority: 110,

  addProseMirrorPlugins() {
    let drag: { anchor: number; moved: boolean } | null = null;
    function stop() {
      drag = null;
      return false;
    }

    return [
      new Plugin({
        key: new PluginKey('columnSelection'),
        props: {
          handleDOMEvents: {
            mousedown(view, event) {
              if (!event.altKey || event.button !== 0) return stop();
              const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
              if (!hit || !view.state.doc.resolve(hit.pos).parent.inlineContent) return stop();
              drag = { anchor: hit.pos, moved: false };
              return false;
            },
            mousemove(view, event) {
              if (!drag || !(event.buttons & 1)) return stop();
              const end = view.posAtCoords({ left: event.clientX, top: event.clientY });
              if (!end || (!drag.moved && end.pos === drag.anchor)) return false;
              drag.moved = true;
              applyColumnSelection(view, drag.anchor, drag.anchor, end.pos);
              event.preventDefault();
              return true;
            },
            mouseup: stop,
            mouseleave: stop,
            blur: stop,
          },
        },
      }),
    ];
  },
});

export function applyColumnSelection(
  view: EditorView,
  anchorPos: number,
  startPos: number,
  endPos: number,
) {
  const ranges = computeColumnRanges(view, anchorPos, startPos, endPos);
  // 拖回起点时清除先前的矩形，避免继续输入时替换已经取消的选区。
  if (!ranges.length) {
    const { doc } = view.state;
    if (
      anchorPos < 0 ||
      anchorPos > doc.content.size ||
      !doc.resolve(anchorPos).parent.inlineContent
    )
      return;
    ranges.push({ from: anchorPos, to: anchorPos });
  }
  const tr = view.state.tr;
  if (setCursorRanges(tr, ranges)) view.dispatch(tr);
}

// 竖直方向逐行采样，横向两端交给浏览器命中测试，兼容变宽字体、短行与自动折行。
export function computeColumnRanges(
  view: EditorView,
  anchorPos: number,
  startPos: number,
  endPos: number,
): CursorRange[] {
  const { doc } = view.state;
  if ([anchorPos, startPos, endPos].some((pos) => pos < 0 || pos > doc.content.size)) return [];
  const start = view.coordsAtPos(startPos);
  const end = view.coordsAtPos(endPos);
  const anchorX = anchorPos === startPos ? start.left : view.coordsAtPos(anchorPos).left;
  const startY = (start.top + start.bottom) / 2;
  const endY = (end.top + end.bottom) / 2;
  const top = Math.min(startY, endY);
  const height = Math.abs(startY - endY);
  const steps = Math.ceil(height / 4);
  const ranges: CursorRange[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = top + Math.min(height, i * 4);
    const a = view.posAtCoords({ left: anchorX, top: y });
    const b = view.posAtCoords({ left: end.left, top: y });
    if (!a || !b || a.pos === b.pos) continue;
    const from = Math.min(a.pos, b.pos);
    const to = Math.max(a.pos, b.pos);
    if (ranges.at(-1)?.from === from) continue;
    const $from = doc.resolve(from);
    // 顶层段落的深度为 1。嵌套列表和表格里的命中不能跨容器拼成一个选区。
    if ($from.depth !== 1 || !$from.parent.isTextblock || !$from.sameParent(doc.resolve(to)))
      continue;
    ranges.push({ from, to });
  }
  return ranges;
}
