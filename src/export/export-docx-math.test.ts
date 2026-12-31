import type { JSONContent } from '@tiptap/core';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';

async function documentXml(doc: JSONContent) {
  const blob = await exportToDocx(doc, { title: '公式' });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const xml = await zip.file('word/document.xml')!.async('string');
  const word = new DOMParser().parseFromString(xml, 'application/xml');
  expect(word.querySelector('parsererror')).toBeNull();
  return word;
}

function math(parent: Element | Document, name: string) {
  return Array.from(
    parent.getElementsByTagNameNS(
      'http://schemas.openxmlformats.org/officeDocument/2006/math',
      name,
    ),
  );
}

const display = (latex: string) => ({ type: 'mathDisplay', attrs: { latex } });

describe('可编辑的 Word 公式', () => {
  it('从 Markdown 保留行内位置、独立段落、分数与多层根式', async () => {
    const word = await documentXml(
      parseMarkdown(String.raw`前 $E=mc^2$ 后

$$
\frac{\sqrt[3]{x_i^2}}{\sqrt{1+y}}
$$`),
    );
    const equations = math(word, 'oMath');
    expect(equations).toHaveLength(2);
    const [inline, block] = equations;
    expect(inline.previousElementSibling?.textContent).toBe('前 ');
    expect(inline.nextElementSibling?.textContent).toBe(' 后');
    expect(math(inline, 'sSup')[0].textContent).toBe('c2');
    expect(math(word, 'oMathPara')[0].firstElementChild).toBe(block);
    const fraction = math(block, 'f')[0];
    expect(math(math(fraction, 'num')[0], 'deg')[0].textContent).toBe('3');
    expect(math(fraction, 'sSubSup')[0].textContent).toBe('xi2');
    expect(math(math(fraction, 'den')[0], 'rad')[0].textContent).toBe('1+y');
    expect(word.documentElement.textContent).not.toContain('$');
  });

  it('积分和求和的上下限与操作数可独立编辑，缺省上下限不产生占位符', async () => {
    const word = await documentXml({
      type: 'doc',
      content: [
        display(String.raw`\int_0^1 x^2\,dx + \sum_{i=1}^n a_i`),
        display(String.raw`\int x\,dx`),
      ],
    });
    const ops = math(word, 'nary');
    expect(ops.map((op) => math(op, 'chr')[0].getAttribute('m:val'))).toEqual(['∫', '∑', '∫']);
    expect(ops.map((op) => math(op, 'sub')[0].textContent)).toEqual(['0', 'i=1', '']);
    expect(ops.map((op) => math(op, 'sup')[0].textContent)).toEqual(['1', 'n', '']);
    expect(math(ops[0], 'sSup')[0].textContent).toBe('x2');
    expect(math(ops[1], 'sSub')[0].textContent).toBe('ai');
    expect(math(ops[2], 'subHide')[0].getAttribute('m:val')).toBe('1');
    expect(math(ops[2], 'supHide')[0].getAttribute('m:val')).toBe('1');
  });

  it('矩阵保留行、列、定界符和单元格中的公式', async () => {
    const word = await documentXml({
      type: 'doc',
      content: [display(String.raw`A=\begin{pmatrix}a&b\\c&\frac{1}{2}\end{pmatrix}`)],
    });
    const delimiters = math(word, 'd')[0];
    expect(math(delimiters, 'begChr')[0].getAttribute('m:val')).toBe('(');
    expect(math(delimiters, 'endChr')[0].getAttribute('m:val')).toBe(')');
    const matrix = math(delimiters, 'm')[0];
    expect(math(matrix, 'count')[0].getAttribute('m:val')).toBe('2');
    expect(
      math(matrix, 'mr').map((row) => Array.from(row.children, (cell) => cell.textContent)),
    ).toEqual([
      ['a', 'b'],
      ['c', '12'],
    ]);
    expect(math(matrix, 'f')).toHaveLength(1);
  });

  it('连续积分按层嵌套，只有下限的求和保留上下限位置', async () => {
    const word = await documentXml({
      type: 'doc',
      content: [display(String.raw`\int_0^1\int_0^2 x\,dx\,dy \quad \sum_i a_i`)],
    });
    const [outer, inner, sum] = math(word, 'nary');
    expect(math(outer, 'nary')).toEqual([inner]);
    expect(math(inner, 'sup')[0].textContent).toBe('2');
    expect(math(sum, 'limLoc')[0].getAttribute('m:val')).toBe('undOvr');
    expect(math(sum, 'supHide')).toHaveLength(1);
  });

  it('列表和表格中的公式保留不等号、希腊字母和中文', async () => {
    const word = await documentXml(
      parseMarkdown(String.raw`- 当 $\alpha < 2$ 时

| 条件 |
| --- |
| $x_1 \ge 0\text{成立}$ |`),
    );
    const equations = math(word, 'oMath');
    expect(equations.map((eq) => eq.textContent)).toEqual(['α<2', 'x1≥0成立']);
    expect(math(word.getElementsByTagName('w:tbl')[0], 'sSub')).toHaveLength(1);
  });

  it('无效、超限和无法无损转换的公式整条回退，保留多行和相邻公式', async () => {
    const sources = [
      String.raw`\frac{1}{`,
      String.raw`x+\hat y`,
      String.raw`\href{https://example.org}{x}`,
      String.raw`\binom{n}{k}`,
      String.raw`\sqrt{`.repeat(70) + 'x' + '}'.repeat(70),
      '\\int '.repeat(65) + 'x',
      'x'.repeat(10001),
    ];
    const word = await documentXml({
      type: 'doc',
      content: [...sources.map(display), display('x < y\n  \\unknown{a&b}'), display('x+1')],
    });
    const text = Array.from(word.getElementsByTagName('w:t'), (el) => el.textContent);
    expect(text.slice(1)).toEqual([
      ...sources.map((s) => `$$${s}$$`),
      '$$x < y',
      '  \\unknown{a&b}$$',
    ]);
    expect(word.getElementsByTagName('w:br')).toHaveLength(1);
    expect(math(word, 'oMath').map((eq) => eq.textContent)).toEqual(['x+1']);
  });
});
