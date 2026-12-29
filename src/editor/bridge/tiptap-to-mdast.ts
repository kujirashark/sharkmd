import type { JSONContent } from '@tiptap/core';
import type { Root, RootContent, PhrasingContent, BlockContent, Table } from 'mdast';

type Mark = NonNullable<JSONContent['marks']>[number];

function sameMark(a: Mark, b: Mark) {
  return a.type === b.type && (a.type !== 'link' ||
    (a.attrs?.href === b.attrs?.href && a.attrs?.title === b.attrs?.title));
}

// 嵌套格式在编辑器中会拆成多个相邻节点。按连续的共同标记分组，避免链接断裂、
// 相邻星号相互干扰，以及把已经包装过的节点误读成空的行内代码。
function inline(nodes: JSONContent[] = []): PhrasingContent[] {
  const result: PhrasingContent[] = [];
  for (let i = 0; i < nodes.length;) {
    const node = nodes[i];
    const marks = node.marks ?? [];
    let outer: Mark | undefined;
    let end = i;
    for (const mark of marks) {
      if (!['bold', 'italic', 'strike', 'link'].includes(mark.type)) continue;
      let j = i + 1;
      while (j < nodes.length && nodes[j].marks?.some((m) => sameMark(m, mark))) j++;
      if (j > end) { outer = mark; end = j; }
    }
    if (outer) {
      const children = inline(nodes.slice(i, end).map((child) => ({
        ...child, marks: child.marks?.filter((m) => !sameMark(m, outer)),
      })));
      if (outer.type === 'link') {
        result.push({ type: 'link', url: outer.attrs?.href ?? '', title: outer.attrs?.title ?? null, children });
      } else {
        const type = outer.type === 'bold' ? 'strong' : outer.type === 'italic' ? 'emphasis' : 'delete';
        result.push({ type, children });
      }
      i = end;
      continue;
    }
    if (node.type === 'text') {
      const type = marks.some((m) => m.type === 'code') ? 'inlineCode'
        : marks.some((m) => m.type === 'markdownSource') ? 'html' : 'text';
      result.push({ type, value: node.text ?? '' });
    } else if (node.type === 'hardBreak') result.push({ type: 'break' });
    else if (node.type === 'image') result.push({ type: 'image', url: node.attrs?.src ?? '',
      alt: node.attrs?.alt ?? null, title: node.attrs?.title ?? null });
    else if (node.type === 'mathInline') result.push({ type: 'inlineMath', value: node.attrs?.latex ?? '' });
    i++;
  }
  return result;
}

function convertBlock(node: JSONContent): RootContent[] {
  switch (node.type) {
    case 'paragraph':
      return [{ type: 'paragraph', children: inline(node.content) }];
    case 'heading':
      return [{ type: 'heading', depth: node.attrs?.level ?? 1, children: inline(node.content) }];
    case 'blockquote':
      return [{ type: 'blockquote', children: (node.content ?? []).flatMap((c) => convertBlock(c)) as BlockContent[] } as any];
    case 'codeBlock': {
      const text = (node.content ?? []).map((c) => (c.type === 'text' ? c.text ?? '' : '')).join('');
      return [{ type: 'code', lang: node.attrs?.language ?? null, meta: node.attrs?.meta ?? null, value: text }];
    }
    case 'mathDisplay': {
      return [{ type: 'math', value: (node.attrs!.latex as string) ?? '' } as any];
    }
    case 'taskList': {
      const items = (node.content ?? []).map((li) => ({
        type: 'listItem',
        checked: li.attrs?.checked === true,
        spread: false,
        children: (li.content ?? []).flatMap((c) => convertBlock(c)) as BlockContent[],
      })) as any;
      return [{
        type: 'list',
        ordered: false,
        spread: false,
        children: items,
      } as any];
    }
    case 'bulletList':
    case 'orderedList': {
      const items = (node.content ?? []).map((li) => ({
        type: 'listItem',
        checked: li.attrs?.checked ?? null,
        spread: false,
        children: (li.content ?? []).flatMap((c) => convertBlock(c)) as BlockContent[],
      })) as any;
      return [{
        type: 'list',
        ordered: node.type === 'orderedList',
        start: node.type === 'orderedList' ? (node.attrs?.start ?? node.attrs?.order ?? 1) : undefined,
        spread: false,
        children: items,
      } as any];
    }
    case 'horizontalRule':
      return [{ type: 'thematicBreak' } as any];
    case 'image':
      return [{ type: 'image', url: node.attrs!.src as string, alt: (node.attrs!.alt as string | null) ?? null } as any];
    case 'table': {
      const rows = (node.content ?? []).filter((c) => c.type === 'tableRow');
      const table: Table = { type: 'table', align: rows[0]?.content?.map((cell) => cell.attrs?.align ?? null), children: rows.map((row) => ({
        type: 'tableRow',
        children: (row.content ?? []).map((cell) => ({
          type: 'tableCell',
          children: (cell.content ?? []).flatMap((c, i) => [
            ...(i ? [{ type: 'html' as const, value: '<br>' }] : []), ...inline(c.content),
          ]),
        })),
      })) };
      return [table];
    }
    default:
      return [];
  }
}

export function tiptapToMdast(doc: JSONContent): Root {
  return {
    type: 'root',
    children: (doc.content ?? []).flatMap(convertBlock) as BlockContent[],
  } as Root;
}
