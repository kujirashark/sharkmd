import JSZip from 'jszip';
import { assert, describe, expect, it } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';

function value(element: Element, tag: string) {
  return element.getElementsByTagName(`w:${tag}`)[0]?.getAttribute('w:val');
}

function byId(
  parent: Document | Element,
  tag: string,
  attr: string,
  id: string | null | undefined,
) {
  assert.isString(id);
  return Array.from(parent.getElementsByTagName(`w:${tag}`)).find(
    (element) => element.getAttribute(`w:${attr}`) === id,
  );
}

async function exportParagraphs(markdown: string) {
  const blob = await exportToDocx(parseMarkdown(markdown), { title: '列表' });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const readXml = async (name: string) => {
    const xml = await zip.file(`word/${name}.xml`)!.async('string');
    return new DOMParser().parseFromString(xml, 'application/xml');
  };
  const doc = await readXml('document');
  const definitions = await readXml('numbering');

  // 跳过作者日期段，沿正文编号找到实例和对应层级，避免只检查文本而漏掉无效引用。
  return Array.from(doc.getElementsByTagName('w:p'))
    .slice(1)
    .map((p) => {
      const text = p.textContent;
      const id = value(p, 'numId');
      if (id === undefined) return { text };
      expect(id).toMatch(/^[1-9]\d*$/);
      const level = value(p, 'ilvl');
      expect(level).toMatch(/^[0-8]$/);
      const num = byId(definitions, 'num', 'numId', id);
      assert(num, `找不到编号实例 ${id}`);
      const abstractId = value(num, 'abstractNumId');
      const abstract = byId(definitions, 'abstractNum', 'abstractNumId', abstractId);
      assert(abstract, `找不到编号定义 ${abstractId}`);
      const style = byId(abstract, 'lvl', 'ilvl', level);
      assert(style, `编号定义 ${abstractId} 缺少第 ${level} 层`);
      const override = byId(num, 'lvlOverride', 'ilvl', level);
      const start = (override && value(override, 'startOverride')) ?? value(style, 'start');
      return { text, id, abstractId, level, format: value(style, 'numFmt'), start };
    });
}

describe('Word 列表导出', () => {
  it('单独的任务列表只显示复选框，保留续段和嵌套任务', async () => {
    const paragraphs = await exportParagraphs(
      '- [x] 已完成\n\n  补充内容\n\n  - [ ] 子任务\n- [ ] 下一项',
    );
    expect(paragraphs).toEqual([
      { text: '☑ 已完成' },
      { text: '补充内容' },
      { text: '☐ 子任务' },
      { text: '☐ 下一项' },
    ]);
  });

  it('有序和无序列表使用有效的 Word 编号，续段不占用序号', async () => {
    const paragraphs = await exportParagraphs(
      '3. 开始\n\n   续段\n\n   - 子项\n     1. 细项\n4. 结束',
    );
    expect(paragraphs).toMatchObject([
      { text: '开始', format: 'decimal', start: '3', level: '0' },
      { text: '续段' },
      { text: '子项', format: 'bullet', level: '1' },
      { text: '细项', format: 'decimal', start: '1', level: '2' },
      { text: '结束', format: 'decimal', level: '0' },
    ]);
    expect(paragraphs[1].id).toBeUndefined();
    expect(paragraphs[4].id).toBe(paragraphs[0].id);
  });

  it('分开的有序列表分别从指定序号开始，包括从零开始的列表', async () => {
    const paragraphs = await exportParagraphs('1. 甲\n\n分隔\n\n1. 乙\n\n分隔\n\n0. 丙');
    expect(paragraphs[0].start).toBe('1');
    expect(paragraphs[2].start).toBe('1');
    expect(paragraphs[0].id).not.toBe(paragraphs[2].id);
    expect(paragraphs[4].start).toBe('0');
  });

  it('不同父项下的有序列表使用独立定义，防止 WPS 跨组续号', async () => {
    const paragraphs = await exportParagraphs('- 甲\n\n  5. 甲五\n  6. 甲六\n- 乙\n\n  5. 乙五');
    expect(paragraphs[1]).toMatchObject({ text: '甲五', level: '1', start: '5' });
    expect(paragraphs[3]).toMatchObject({ text: '乙', level: '0' });
    expect(paragraphs[4]).toMatchObject({ text: '乙五', level: '1', start: '5' });
    expect(paragraphs[1].abstractId).not.toBe(paragraphs[4].abstractId);
  });

  it('混排普通项目和任务时分别保留项目符号和完成状态', async () => {
    const paragraphs = await exportParagraphs('- 普通项目\n- [x] 已完成\n- [ ] 未完成');
    expect(paragraphs[0]).toMatchObject({ text: '普通项目', format: 'bullet', level: '0' });
    expect(paragraphs.slice(1)).toEqual([{ text: '☑ 已完成' }, { text: '☐ 未完成' }]);
  });

  it('引用中保留多段正文、编号和嵌套任务', async () => {
    const paragraphs = await exportParagraphs(
      '> **说明**\n>\n> 2. 第二项\n>    - [x] 子任务\n> 3. 第三项\n\n引用之外',
    );
    expect(paragraphs).toMatchObject([
      { text: '说明' },
      { text: '第二项', format: 'decimal', start: '2' },
      { text: '☑ 子任务' },
      { text: '第三项', format: 'decimal' },
      { text: '引用之外' },
    ]);
  });

  it('超过 Word 支持的九层时保留正文并沿用最深层级', async () => {
    const lines = Array.from({ length: 10 }, (_, i) => `${'  '.repeat(i)}- 项目${i}`);
    const paragraphs = await exportParagraphs(lines.join('\n'));
    expect(paragraphs).toHaveLength(10);
    expect(paragraphs[9]).toMatchObject({ text: '项目9', level: '8', format: 'bullet' });
  });
});
