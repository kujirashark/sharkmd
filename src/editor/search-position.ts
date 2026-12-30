import type { JSONContent } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { markdownSourceMap } from './bridge';
import type { MarkdownSpan } from './bridge/mdast-to-tiptap';

/** Rust 的行列从 1 开始，列按 Unicode 码点计数；MDAST 和 ProseMirror 使用 UTF-16。 */
function sourceOffset(source: string, line: number, col: number) {
  let offset = 0;
  for (let i = 1; i < line; i++) {
    const newline = source.indexOf('\n', offset);
    if (newline < 0) return source.length;
    offset = newline + 1;
  }
  for (let i = 1; i < col && offset < source.length; i++) {
    if (source[offset] === '\n' || source.startsWith('\r\n', offset)) break;
    offset += source.codePointAt(offset)! > 0xffff ? 2 : 1;
  }
  return offset;
}

function offsetInSpan(source: string, span: MarkdownSpan, target: number) {
  const { start, end, text, type } = span;
  if (target <= start) return 0;
  if (target >= end) return text?.length ?? 1;
  if (!text) return 0;
  const raw = source.slice(start, end);
  if (raw === text) return target - start;

  // 代码节点的源码区间包含围栏和语言名，语言名可能与正文相同。
  const body = type === 'code' && /^(`{3,}|~{3,})/.test(raw) ? raw.indexOf('\n') + 1 : 0;
  const index = raw.indexOf(text, body);
  if (index >= 0) return Math.max(0, Math.min(text.length, target - start - index));

  // 转义符或字符引用可能改变前缀长度，后缀原样显示时可以从末尾反推。
  const suffix = raw.slice(target - start);
  if (text.endsWith(suffix)) return text.length - suffix.length;

  // 多行引用、列表续行等会去掉行首标记，按顺序跳过源码中未显示的字符。
  let visible = 0;
  for (let i = body; i < target - start && visible < text.length; i++) {
    if (raw[i] === text[visible]) visible++;
  }
  return visible;
}

/** 将源码位置投影到行内内容，再用实际文档的节点位置跨过段落、列表、表格等边界。 */
export function searchPosition(
  doc: Node,
  value: JSONContent,
  jump: { line: number; col: number },
): number | null {
  const { source, spans } = markdownSourceMap(value);
  const target = sourceOffset(source, jump.line, jump.col);
  let remaining = 0;
  let atEnd = true;
  let previous: MarkdownSpan | undefined;
  for (const span of spans) {
    const size = span.text?.length ?? 1;
    if (target <= span.end) {
      // 行末可能还有关闭标记或链接地址。留在本行；空行则向后找可编辑的位置。
      if (
        previous &&
        target < span.start &&
        source.slice(target, span.start).includes('\n') &&
        !source.slice(previous.end, target).includes('\n')
      )
        break;
      const offset = offsetInSpan(source, span, target);
      remaining += offset;
      atEnd = offset === size;
      break;
    }
    remaining += size;
    previous = span;
  }

  let result: number | null = null;
  doc.descendants((node, pos) => {
    if (result !== null) return false;
    if (!node.isInline) return true;
    // 前一段末尾和下一段开头的行内偏移相同，只有命中末尾时才停在前一段。
    if (remaining < node.nodeSize || (atEnd && remaining === node.nodeSize)) {
      result = pos + remaining;
    } else {
      remaining -= node.nodeSize;
    }
    return false;
  });
  return result;
}
