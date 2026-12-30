import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToHTML } from './export-html';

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
});
