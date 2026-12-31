import { describe, expect, it, vi } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToHTML } from './export-html';

const render = vi.hoisted(() => vi.fn());
vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render } }));

describe('HTML 和 PDF 共用的正文渲染', () => {
  it('保留任务列表、勾选状态、表头和列表起始编号', async () => {
    const md = '- [x] 完成\n- [ ] 待办\n\n5. 第五项\n\n| 列名 |\n| - |\n| 值 |';
    const html = await exportToHTML(parseMarkdown(md), { title: '示例' });
    const page = new DOMParser().parseFromString(html, 'text/html');
    expect(page.querySelectorAll('input[type=checkbox]')).toHaveLength(2);
    expect(page.querySelector('input:checked')?.parentElement?.textContent).toContain('完成');
    expect(page.querySelector('ol')?.start).toBe(5);
    expect(page.querySelector('th')?.textContent).toBe('列名');
  });

  it('为打印版 PDF 注入分页样式和源文件图片基准路径', async () => {
    const html = await exportToHTML(parseMarkdown('# 标题\n\n```ts\nconst value = 1;\n```'), {
      title: '示例',
      basePath: 'C:\\docs\\report.md',
      print: true,
    });
    expect(html).toContain('@page { size: A4;');
    expect(html).toContain('class="pdf-document"');
    expect(html).toContain('<base href="file:///C:/docs/">');
    expect(html).toContain('break-inside: avoid');
  });

  it('普通 HTML 保留源码，打印时只替换成功渲染的图表，清理临时元素', async () => {
    const valid = 'graph TD\n  A --> B';
    const invalid = '无效图表 <示例>';
    const large = `graph TD\n  A[${'字'.repeat(50_000)}] --> B[最后一行]`;
    const doc = parseMarkdown(
      [valid, invalid, large].map((text) => `\`\`\`mermaid\n${text}\n\`\`\``).join('\n\n'),
    );
    render.mockImplementation((_id: string, text: string, element: HTMLElement) => {
      element.classList.add('临时图表');
      if (text === invalid) throw new Error('语法错误');
      return { svg: '<svg><title>流程图</title></svg>' };
    });
    const html = await exportToHTML(doc, { title: '图表' });
    expect(html.match(/<pre class="mermaid">/g)).toHaveLength(3);
    expect(render).not.toHaveBeenCalled();
    const print = await exportToHTML(doc, { title: '图表', print: true, renderMermaid: true });
    expect(render).toHaveBeenCalledTimes(2);
    expect(render.mock.calls.map(([, text]) => text)).toEqual([valid, invalid]);
    expect(document.querySelector('.临时图表')).toBeNull();
    const page = new DOMParser().parseFromString(print, 'text/html');
    expect(page.querySelector('.mermaid-svg svg title')?.textContent).toBe('流程图');
    const source = Array.from(page.querySelectorAll('pre.mermaid'), (el) => el.textContent);
    expect(source).toEqual([invalid, large]);
  });
});
