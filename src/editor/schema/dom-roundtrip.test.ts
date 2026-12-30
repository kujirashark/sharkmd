import { DOMParser, DOMSerializer } from 'prosemirror-model';
import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../bridge';
import { schema } from './index';

function roundTrip(markdown: string) {
  const doc = schema.nodeFromJSON(parseMarkdown(markdown));
  doc.check();
  const container = document.createElement('div');
  container.append(DOMSerializer.fromSchema(schema).serializeFragment(doc.content));
  const parsed = DOMParser.fromSchema(schema).parse(container);
  parsed.check();
  expect(parsed.toJSON()).toEqual(doc.toJSON());
  return container;
}

describe('编辑器文档与 DOM 往返', () => {
  it('保留标题、引用、换行、格式和链接属性', () => {
    const dom = roundTrip(
      '## 标题\n\n> **粗体** 和 *斜体*、~~旧~~、`代码`  \n> [资料](https://example.org "说明")\n\n---',
    );
    expect(dom.querySelector('h2')).toHaveTextContent('标题');
    expect(dom.querySelector('blockquote br')).not.toBeNull();
    expect(dom.querySelector('a')).toHaveAttribute('title', '说明');
    expect(dom.querySelector('hr')).not.toBeNull();
  });

  it('嵌套列表和表格在往返后保持块结构', () => {
    const dom = roundTrip('1. 甲\n   - 子项\n2. 乙\n\n| 项目 | 数量 |\n| - | - |\n| 纸 | 2 |');
    expect(dom.querySelector('ol ul li')).toHaveTextContent('子项');
    expect(dom.querySelectorAll('th')).toHaveLength(2);
    expect(dom.querySelectorAll('td')).toHaveLength(2);
  });

  it('代码块保留空格和换行', () => {
    const dom = roundTrip('```\n  a\n    b\n```');
    expect(dom.querySelector('pre code')?.textContent).toBe('  a\n    b');
  });

  it('任务列表保留已完成与未完成状态', () => {
    const dom = roundTrip('- [x] 完成\n- [ ] 继续');
    expect(dom.querySelector('[data-checked="true"]')).toHaveTextContent('完成');
    expect(dom.querySelector('[data-checked="false"]')).toHaveTextContent('继续');
  });

  it('行内和块级公式以 LaTeX 属性往返', () => {
    const dom = roundTrip('公式 $x+y$\n\n$$\na=b\n$$');
    expect(dom.querySelector('.math-inline')).toHaveAttribute('data-latex', 'x+y');
    expect(dom.querySelector('.math-display')).toHaveAttribute('data-latex', 'a=b');
  });

  it('图片保留相对地址、替代文字和标题', () => {
    const dom = roundTrip('![示例](assets/demo.png "标题")');
    expect(dom.querySelector('img')).toHaveAttribute('src', 'assets/demo.png');
  });
});
