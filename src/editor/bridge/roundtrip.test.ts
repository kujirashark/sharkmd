import { describe, it, expect } from 'vitest';
import { parseMarkdown, serializeMarkdown } from './index';

const samples = [
  '# Title\n\nHello.',
  '**b** *i* ~~s~~ `c` [l](u).',
  '- a\n- b\n  - c\n',
  '1. one\n2. two\n',
  '```ts\nconst x = 1;\n```\n',
  '| a | b |\n| - | - |\n| 1 | 2 |\n',
  '> quote\n',
  '---',
  'text with ![img](a.png)\n',
  '**前 *中* 后** 和 [一 **二** 三](https://example.org)',
  '[`代码`](https://example.org) 与 **`变量`**',
  '##### 五级\n\n###### 六级',
  '7. 第七项\n8. 第八项',
  '正文 ![说明](image.png "标题") 结尾',
  '文字 <kbd>键</kbd> 之后\n\n<!-- 注释 -->',
  '这是[链接][id]。\n\n[id]: https://example.org',
  '说明[^1]\n\n[^1]: 脚注',
  // GFM task list (阶段 0)
  '- [ ] todo\n- [x] done\n',
  '- [x] **bold** task\n  - [ ] nested\n',
  // KaTeX math (阶段 1)
  'inline $E=mc^2$ math.\n',
  '$$\n\\int_0^1 x\\,dx\n$$\n',
];

describe('bridge roundtrip', () => {
  it('表头和空表格单元格符合编辑器节点要求', () => {
    const table = parseMarkdown('| A | B |\n| - | - |\n| 1 |   |').content![0];
    expect(table.content![0].content![0].type).toBe('tableHeader');
    const empty = table.content![1].content![1].content![0];
    expect(empty.type).toBe('paragraph');
    expect(empty.content ?? []).toHaveLength(0);
  });

  it('空文档保留可编辑段落', () => {
    expect(parseMarkdown('').content).toEqual([{ type: 'paragraph' }]);
  });
  for (const md of samples) {
    it(`preserves ${md.slice(0, 30)}`, () => {
      const json = parseMarkdown(md);
      const back = serializeMarkdown(json);
      expect(back.trim()).toBe(md.trim());
    });
  }
});
