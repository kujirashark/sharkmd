import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';

async function readLinks(md: string) {
  const blob = await exportToDocx(parseMarkdown(md), { title: '链接' });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  async function xml(path: string) {
    const doc = new DOMParser().parseFromString(await zip.file(path)!.async('string'), 'text/xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    return doc;
  }
  const doc = await xml('word/document.xml');
  const rels = await xml('word/_rels/document.xml.rels');
  const links = [...doc.getElementsByTagName('w:hyperlink')];
  const targets = links.map((link) => {
    const rel = rels.querySelector(`Relationship[Id="${link.getAttribute('r:id')}"]`);
    expect(rel?.getAttribute('TargetMode')).toBe('External');
    expect(rel?.getAttribute('Type')).toMatch(/\/hyperlink$/);
    return rel?.getAttribute('Target');
  });
  return { doc, links, targets, rels };
}

describe('Word 中的可点击链接', () => {
  it('同一链接中的加粗与普通文字共用目标，列表及表格内保留链接', async () => {
    const { links, targets } = await readLinks(
      '查看[项目 **说明**](https://example.org/doc?a=1&b=2#intro)正文\n\n' +
        '- [邮件](mailto:feedback@example.org)\n\n| 表格 |\n| --- |\n| [链接](http://example.org/a) |',
    );
    expect(targets).toEqual([
      'https://example.org/doc?a=1&b=2#intro',
      'mailto:feedback@example.org',
      'http://example.org/a',
    ]);
    expect(links[0].textContent).toBe('项目 说明');
    expect(links[0].getElementsByTagName('w:b')).toHaveLength(1);
  });

  it('对于本地路径、未知协议和无效地址只保留文字', async () => {
    const { doc, links, rels } = await readLinks(
      '[附件](file:///docs/test.md) [示例](javascript:void) [本地](./next.md) [空](https://)',
    );
    expect(links).toHaveLength(0);
    expect(rels.querySelector('[TargetMode="External"]')).toBeNull();
    expect(doc.documentElement.textContent).toContain('附件 示例 本地 空');
    expect(doc.getElementsByTagName('w:u')).toHaveLength(0);
  });
});
