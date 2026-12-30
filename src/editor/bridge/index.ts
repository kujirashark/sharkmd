import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkStringify from 'remark-stringify';
import type { JSONContent } from '@tiptap/core';
import { mdastToTiptap, type MarkdownSpan } from './mdast-to-tiptap';
import { tiptapToMdast } from './tiptap-to-mdast';

// 映射只随文档快照存活，不写入编辑器 JSON、草稿或导出文件。
const sourceMaps = new WeakMap<JSONContent, { source: string; spans: MarkdownSpan[] }>();

/**
 * Parse a Markdown string into a TipTap-compatible JSONContent document.
 * Combines mdast parsing (GFM + math support) and the mdast → TipTap bridge.
 * On parser failure we fall back to a single code block holding the raw
 * text so the editor never blanks out on malformed input.
 */
export function parseMarkdown(text: string): JSONContent {
  const spans: MarkdownSpan[] = [];
  let doc: JSONContent;
  try {
    const mdast = unified().use(remarkParse).use(remarkGfm).use(remarkMath).parse(text);
    doc = mdastToTiptap(mdast, text, spans);
  } catch {
    spans.length = 0;
    spans.push({ start: 0, end: text.length, type: 'text', text });
    doc = {
      type: 'doc',
      content: [
        {
          type: 'codeBlock',
          attrs: { language: null },
          content: [{ type: 'text', text }],
        },
      ],
    };
  }
  sourceMaps.set(doc, { source: text, spans });
  return doc;
}

export function markdownSourceMap(doc: JSONContent) {
  const original = sourceMaps.get(doc);
  if (original) return original;
  // 编辑或恢复草稿后快照已更换。首次跳转时按当前保存格式重建，保留未保存的编辑。
  const parsed = parseMarkdown(serializeMarkdown(doc));
  const map = sourceMaps.get(parsed)!;
  sourceMaps.set(doc, map);
  return map;
}

/**
 * Serialize a TipTap JSONContent document back into a Markdown string.
 * Combines the TipTap → mdast bridge and mdast stringification (GFM + math,
 * `-` bullets, tight lists) so that round-tripped output is stable for the
 * supported Markdown subset.
 */
export function serializeMarkdown(doc: JSONContent): string {
  const mdast = tiptapToMdast(doc);
  return unified()
    .use(remarkStringify, { bullet: '-', spread: false, rule: '-' } as any)
    .use(remarkGfm)
    .use(remarkMath)
    .stringify(mdast);
}

export { mdastToTiptap, tiptapToMdast };
