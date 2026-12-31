import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';

async function exportXml(markdown: string) {
  const blob = await exportToDocx(parseMarkdown(markdown), { title: '排版' });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const read = async (part: string) => {
    const xml = await zip.file(`word/${part}.xml`)!.async('string');
    return new DOMParser().parseFromString(xml, 'application/xml');
  };
  return { doc: await read('document'), styles: await read('styles') };
}

function child(root: Document | Element, name: string) {
  return root.getElementsByTagName(`w:${name}`)[0];
}

describe('Word 分页和字体', () => {
  it('正文中西文分别指定字体，行距随公式高度调整，六级标题和下段同页', async () => {
    const { styles } = await exportXml('# 标题\n\n正文 $x^2$');
    const defaults = child(styles, 'docDefaults');
    expect(child(defaults, 'rFonts').getAttribute('w:eastAsia')).toBe('SimSun');
    expect(child(defaults, 'rFonts').getAttribute('w:ascii')).toBe('Calibri');
    expect(child(defaults, 'spacing').getAttribute('w:lineRule')).toBe('auto');
    expect(child(defaults, 'spacing').getAttribute('w:line')).toBe('300');
    const headings = Array.from(styles.getElementsByTagName('w:style')).filter((style) =>
      /^Heading[1-6]$/.test(style.getAttribute('w:styleId') ?? ''),
    );
    expect(headings).toHaveLength(6);
    for (const heading of headings) {
      expect(child(heading, 'rFonts').getAttribute('w:eastAsia')).toBe('Microsoft YaHei');
      expect(child(heading, 'keepNext')).toBeDefined();
      expect(child(heading, 'keepLines')).toBeDefined();
      expect(child(heading, 'outlineLvl').getAttribute('w:val')).toBe(
        String(Number(heading.getAttribute('w:styleId')!.at(-1)) - 1),
      );
    }
  });

  it('长表格只重复首行表头，保留内边距，短行尽量不跨页拆分', async () => {
    const rows = Array.from({ length: 60 }, (_, i) => `| ${i + 1} | 第 ${i + 1} 项 |`);
    const { doc } = await exportXml(['| 编号 | 说明 |', '| --- | --- |', ...rows].join('\n'));
    const table = child(doc, 'tbl');
    const tr = Array.from(table.getElementsByTagName('w:tr'));
    expect(tr).toHaveLength(61);
    expect(table.getElementsByTagName('w:tblHeader')).toHaveLength(1);
    expect(child(tr[0], 'tblHeader')).toBeDefined();
    expect(table.getElementsByTagName('w:cantSplit')).toHaveLength(61);
    const margins = child(table, 'tblCellMar');
    expect(child(margins, 'left').getAttribute('w:w')).toBe('120');
    expect(child(margins, 'top').getAttribute('w:w')).toBe('60');
    expect(child(tr[1], 'spacing').getAttribute('w:after')).toBe('0');
    expect(tr.at(-1)?.textContent).toContain('第 60 项');
  });
});
