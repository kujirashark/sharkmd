import { describe, expect, it } from 'vitest';
import { mdastToTiptap, parseMarkdown, serializeMarkdown, tiptapToMdast } from './index';

describe('Markdown 结构兼容', () => {
  it('支持旧文档的 order 属性，无序号时从 1 开始', () => {
    const item = { type: 'listItem', content: parseMarkdown('步骤').content };
    const ordered = { type: 'orderedList', content: [item] };
    const root = tiptapToMdast({ content: [{ ...ordered, attrs: { order: 7 } }, ordered] });
    expect(root.children).toMatchObject([{ start: 7 }, { start: 1 }]);
  });

  it('旧版块级图片、缺省标题和空代码块仍可保存', () => {
    const doc = tiptapToMdast({
      content: [
        { type: 'heading', content: [{ type: 'text', text: '示例' }] },
        { type: 'image', attrs: { src: 'assets/a.png' } },
        { type: 'codeBlock' },
      ],
    });
    expect(doc.children).toEqual([
      { type: 'heading', depth: 1, children: [{ type: 'text', value: '示例' }] },
      { type: 'image', url: 'assets/a.png', alt: null },
      { type: 'code', lang: null, meta: null, value: '' },
    ]);
  });

  it('没有源位置的语法树保留 HTML、空引用和列表的首个可编辑段落', () => {
    const doc = mdastToTiptap({
      type: 'root',
      children: [
        { type: 'html', value: '<!-- 备注 -->' },
        { type: 'blockquote', children: [] },
        {
          type: 'list',
          ordered: true,
          children: [{ type: 'listItem', children: [{ type: 'code', value: '' }] }],
        },
      ],
    });
    expect(doc.content).toMatchObject([
      {
        type: 'paragraph',
        content: [{ text: '<!-- 备注 -->', marks: [{ type: 'markdownSource' }] }],
      },
      { type: 'blockquote', content: [{ type: 'paragraph' }] },
      {
        type: 'orderedList',
        attrs: { start: 1 },
        content: [
          {
            type: 'listItem',
            content: [{ type: 'paragraph' }, { type: 'codeBlock', content: [] }],
          },
        ],
      },
    ]);
  });

  it('表格单元格中的多个段落使用换行标记分隔', () => {
    const doc = parseMarkdown('| 标题 |\n| - |\n| 第一行 |');
    const cell = doc.content![0].content![1].content![0];
    cell.content!.push(...parseMarkdown('第二行').content!);
    expect(serializeMarkdown(doc)).toContain('第一行<br>第二行');
  });
});
