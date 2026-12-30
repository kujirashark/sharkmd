import type { Root, RootContent, PhrasingContent, ListItem } from 'mdast';
import type { JSONContent } from '@tiptap/core';

type Marks = NonNullable<JSONContent['marks']>;

export interface MarkdownSpan {
  start: number;
  end: number;
  text?: string;
  type: RootContent['type'];
}

export function mdastToTiptap(root: Root, source = '', spans?: MarkdownSpan[]): JSONContent {
  // 按渲染顺序记录行内节点的源码区间。格式标记不占位置，图片、公式和硬换行各占一位。
  function leaf(node: RootContent, result: JSONContent): JSONContent[] {
    const { start, end } = node.position ?? {};
    if (spans && start?.offset != null && end?.offset != null) {
      spans.push({ start: start.offset, end: end.offset, type: node.type, text: result.text });
    }
    return [result];
  }

  function text(node: RootContent, value: string, marks: Marks = []): JSONContent[] {
    // ProseMirror 禁止空文本节点，空单元格和空段落用空内容表示。
    return value
      ? leaf(node, { type: 'text', text: value, marks: marks.length ? marks : undefined })
      : [];
  }

  function raw(node: RootContent, marks: Marks = []) {
    const pos = node.position;
    const value =
      pos && source
        ? source.slice(pos.start.offset, pos.end.offset)
        : 'value' in node
          ? node.value
          : '';
    return text(node, value, [...marks, { type: 'markdownSource' }]);
  }

  function inline(nodes: PhrasingContent[], marks: Marks = []): JSONContent[] {
    return nodes.flatMap((node): JSONContent[] => {
      switch (node.type) {
        case 'text':
          return text(node, node.value, marks);
        case 'strong':
          return inline(node.children, [...marks, { type: 'bold' }]);
        case 'emphasis':
          return inline(node.children, [...marks, { type: 'italic' }]);
        case 'delete':
          return inline(node.children, [...marks, { type: 'strike' }]);
        case 'inlineCode':
          return text(node, node.value, [...marks, { type: 'code' }]);
        case 'link':
          return node.children.length
            ? inline(node.children, [
                ...marks,
                {
                  type: 'link',
                  attrs: { href: node.url, title: node.title ?? null },
                },
              ])
            : raw(node, marks);
        case 'break':
          return leaf(node, { type: 'hardBreak', marks });
        case 'image':
          return leaf(node, {
            type: 'image',
            marks,
            attrs: {
              src: node.url,
              alt: node.alt ?? null,
              title: node.title ?? null,
            },
          });
        case 'inlineMath':
          return leaf(node, { type: 'mathInline', attrs: { latex: node.value }, marks });
        default:
          return raw(node, marks);
      }
    });
  }

  function listItem(item: ListItem, task: boolean): JSONContent {
    const content = item.children.map(block);
    if (content[0]?.type !== 'paragraph') content.unshift({ type: 'paragraph' });
    return {
      type: task ? 'taskItem' : 'listItem',
      content,
      attrs: item.checked == null ? undefined : { checked: item.checked },
    };
  }

  function block(node: RootContent): JSONContent {
    switch (node.type) {
      case 'paragraph':
        return { type: 'paragraph', content: inline(node.children) };
      case 'heading':
        return { type: 'heading', attrs: { level: node.depth }, content: inline(node.children) };
      case 'blockquote':
        return {
          type: 'blockquote',
          content: node.children.length ? node.children.map(block) : [{ type: 'paragraph' }],
        };
      case 'code':
        return {
          type: 'codeBlock',
          attrs: { language: node.lang ?? null, meta: node.meta ?? null },
          content: text(node, node.value),
        };
      case 'math':
        return { type: 'mathDisplay', attrs: { latex: node.value } };
      case 'list': {
        const task = !node.ordered && node.children.every((li) => li.checked != null);
        return {
          type: task ? 'taskList' : node.ordered ? 'orderedList' : 'bulletList',
          attrs: node.ordered ? { start: node.start ?? 1 } : undefined,
          content: node.children.map((li) => listItem(li, task)),
        };
      }
      case 'thematicBreak':
        return { type: 'horizontalRule' };
      case 'table': {
        const width = node.children.reduce((max, row) => Math.max(max, row.children.length), 0);
        return {
          type: 'table',
          content: node.children.map((row, i) => ({
            type: 'tableRow',
            content: Array.from({ length: width }, (_, col) => ({
              type: i === 0 ? 'tableHeader' : 'tableCell',
              attrs: i === 0 && node.align?.[col] ? { align: node.align[col] } : undefined,
              content: [{ type: 'paragraph', content: inline(row.children[col]?.children ?? []) }],
            })),
          })),
        };
      }
      default:
        return { type: 'paragraph', content: raw(node) };
    }
  }

  return {
    type: 'doc',
    content: root.children.length ? root.children.map(block) : [{ type: 'paragraph' }],
  };
}
