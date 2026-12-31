import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';
import { exportToHTML } from './export-html';

const samples = [
  {
    file: 'technical-proposal.md',
    title: '技术方案',
    expected: ['文档交付平台技术方案', 'flowchart', '实施计划'],
  },
  {
    file: 'weekly-report.md',
    title: '工作周报',
    expected: [
      '2026 年第 52 周工作周报',
      '导出质量需要同时满足内容结构正确和办公软件显示稳定两个条件。',
    ],
    docxOnly: ['☑', '☐'],
    htmlOnly: ['<blockquote>', 'type="checkbox"'],
  },
  {
    file: 'paper.md',
    title: '论文样例',
    expected: ['本地文档交付工具的可用性研究样例', '结构保持率'],
    docxOnly: ['<m:sSup>', '<m:oMathPara>', '<m:f>', '<m:t>×</m:t>'],
    htmlOnly: ['class="katex"', 'class="math-display"'],
  },
  {
    file: 'table-heavy.md',
    title: '表格型文档',
    expected: ['项目接口字段说明', 'documentId', '长文本允许在单元格内换行'],
  },
] as const;

async function readSample(file: string): Promise<{ markdown: string; path: string }> {
  const path = resolve(process.cwd(), 'docs', 'samples', file);
  return { markdown: await readFile(path, 'utf8'), path };
}

async function readDocumentXml(blob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  return zip.file('word/document.xml')?.async('string') ?? '';
}

describe('文档样例的导出回归', () => {
  for (const sample of samples) {
    it(`${sample.title}可以生成结构完整的 DOCX 和 HTML`, async () => {
      const { markdown, path } = await readSample(sample.file);
      const doc = parseMarkdown(markdown);
      const html = await exportToHTML(doc, { title: sample.title, basePath: path });
      const xml = await readDocumentXml(await exportToDocx(doc, { title: sample.title }));

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<body');
      expect(xml).toContain('<w:document');
      expect(xml).toContain('<w:tbl>');
      for (const text of sample.expected) {
        expect(html).toContain(text);
        expect(xml).toContain(text);
      }
      if ('docxOnly' in sample) {
        for (const text of sample.docxOnly) expect(xml).toContain(text);
        for (const text of sample.htmlOnly) expect(html).toContain(text);
      }
    });
  }

  it('均方根笔记的下载样例与原稿导出都有 12 条可编辑公式', async () => {
    const { markdown, path } = await readSample('math-notes.md');
    const zip = await JSZip.loadAsync(await readFile(path.replace(/\.md$/, '.docx')), {
      checkCRC32: true,
    });
    const sample = await zip.file('word/document.xml')!.async('string');
    const exported = await readDocumentXml(
      await exportToDocx(parseMarkdown(markdown), { title: '均方根笔记' }),
    );
    const equations = [sample, exported].map((xml) => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      expect(doc.getElementsByTagName('m:oMath')).toHaveLength(12);
      expect(doc.getElementsByTagName('m:oMathPara')).toHaveLength(4);
      expect(doc.getElementsByTagName('m:nary')).toHaveLength(2);
      expect(doc.getElementsByTagName('m:m')).toHaveLength(1);
      expect(doc.getElementsByTagName('w:tbl')[0].getElementsByTagName('m:oMath')).toHaveLength(4);
      return Array.from(doc.getElementsByTagName('m:oMath'), (eq) => eq.textContent);
    });
    expect(equations[0][0]).toBe('x1=3');
    expect(equations[1]).toEqual(equations[0]);
  });

  it('技术方案中的 Mermaid 提示和各行源码之间使用 Word 换行符', async () => {
    const { markdown } = await readSample('technical-proposal.md');
    const doc = parseMarkdown(markdown);
    const xml = await readDocumentXml(await exportToDocx(doc, { title: '技术方案' }));
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    const diagram = Array.from(document.getElementsByTagName('w:p')).find((p) =>
      p.textContent?.startsWith('[Mermaid'),
    );
    const source = markdown.split('```mermaid')[1].split('```')[0].trim().split(/\r?\n/);
    expect(diagram?.getElementsByTagName('w:br')).toHaveLength(source.length);
    const lines = Array.from(diagram!.getElementsByTagName('w:t'), (el) => el.textContent);
    expect(lines.slice(1)).toEqual(source);
  });
});
