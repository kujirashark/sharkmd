import katex from 'katex';
import {
  BuilderElement,
  Math as WordMath,
  MathFraction,
  MathRadical,
  MathRun,
  MathSubScript,
  MathSubSuperScript,
  MathSuperScript,
  TextRun,
  type MathComponent,
  type ParagraphChild,
} from 'docx';

// 沿用编辑器的 KaTeX 解析规则。只读 MathML 的表达式树，不把 HTML 或注解写入 Word。
export function formulaRuns(latex: string, display: boolean): ParagraphChild[] {
  try {
    if (!latex.trim() || latex.length > 10000) throw new Error('公式为空或过长');
    const markup = katex.renderToString(latex, {
      output: 'mathml',
      displayMode: display,
      throwOnError: true,
      trust: false,
      maxExpand: 500,
      maxSize: 20,
    });
    const xml = new DOMParser().parseFromString(markup, 'application/xml');
    const root = xml.querySelector('semantics')?.firstElementChild;
    if (
      xml.querySelector('parsererror') ||
      !root?.textContent?.trim() ||
      root.getElementsByTagName('*').length > 2048
    ) {
      throw new Error('公式结构无效或过大');
    }
    // 序列化发生在整个文档打包时，提前拦截过深的表达式，避免影响其他段落。
    checkDepth(root, 0);
    const equation = new WordMath({ children: convert(root) });
    return [display ? element('oMathPara', [equation]) : equation];
  } catch {
    // 任何一个子表达式无法转换时整条回退，避免导出一个含义不同的公式。
    const fence = display ? '$$' : '$';
    return `${fence}${latex}${fence}`
      .split(/\r\n?|\n/)
      .map((text, i) => new TextRun({ text, break: i ? 1 : undefined, font: 'Cambria Math' }));
  }
}

function checkDepth(node: Element, depth: number) {
  if (depth > 64) throw new Error('公式嵌套过深');
  for (const child of node.children) checkDepth(child, depth + 1);
}

// docx 未封装的 OMML 结构使用同一个 XML 构建器，标签名固定，内容交给库转义。
function element(name: string, children: MathComponent[]) {
  return new BuilderElement({ name: `m:${name}`, children });
}

function property(name: string, value: string) {
  return new BuilderElement({ name: `m:${name}`, attributes: { val: { key: 'm:val', value } } });
}

function convert(node: Element): MathComponent[] {
  const parts = Array.from(node.children);
  const [base, second, third] = parts;
  switch (node.localName) {
    case 'mi':
    case 'mn':
    case 'mo':
    case 'mtext': {
      const text = node.textContent ?? '';
      const variant = node.getAttribute('mathvariant');
      if (variant && variant !== 'normal' && variant !== 'italic') throw new Error('特殊数学字体');
      if (node.localName === 'mtext' || variant === 'normal') {
        const literal = element('t', []).addChildElement(text);
        return [element('r', [element('rPr', [element('nor', [])]), literal])];
      }
      return [new MathRun(text)];
    }
    case 'mspace': {
      const width = node.getAttribute('width');
      if (width === '1em' || width === '2em')
        return [new MathRun(width === '1em' ? '\u2003' : '\u2003\u2003')];
      throw new Error('不支持的公式间距');
    }
    case 'mstyle':
      if (node.getAttributeNames().some((name) => !['scriptlevel', 'displaystyle'].includes(name)))
        throw new Error('不支持的公式样式');
      return row(parts);
    case 'mrow':
    case 'mtd':
      return row(parts);
    case 'mfrac':
      if (node.hasAttribute('linethickness')) throw new Error('非标准分数线');
      return [new MathFraction({ numerator: convert(base), denominator: convert(second) })];
    case 'msqrt':
      return [new MathRadical({ children: row(parts) })];
    case 'mroot':
      return [new MathRadical({ children: convert(base), degree: convert(second) })];
    case 'msub':
      return [new MathSubScript({ children: convert(base), subScript: convert(second) })];
    case 'msup':
      return [new MathSuperScript({ children: convert(base), superScript: convert(second) })];
    case 'msubsup':
      return [
        new MathSubSuperScript({
          children: convert(base),
          subScript: convert(second),
          superScript: convert(third),
        }),
      ];
    case 'mtable':
      return [matrix(node, parts)];
    default:
      throw new Error('不支持的公式结构');
  }
}

function row(parts: Element[]): MathComponent[] {
  const first = parts[0];
  const last = parts.at(-1);
  if (parts.length >= 3 && first.hasAttribute('fence') && last?.hasAttribute('fence')) {
    const props = element('dPr', [
      property('begChr', first.textContent ?? ''),
      property('endChr', last.textContent ?? ''),
    ]);
    return [element('d', [props, element('e', row(parts.slice(1, -1)))])];
  }

  // 从右向左合并相邻的运算符和操作数，连续积分可逐层嵌套。
  const groups: MathComponent[][] = [];
  let consecutive = 0;
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    const symbol = operator(part);
    if (!symbol) {
      consecutive = 0;
      groups.push(convert(part));
      continue;
    }
    if (++consecutive > 64) throw new Error('连续运算符过多');
    const next = parts[i + 1];
    const takeNext = next && (next.localName !== 'mo' || operator(next));
    groups.push([nary(part, symbol, takeNext ? groups.pop()! : [])]);
  }
  return groups.reverse().flat();
}

function operator(part: Element) {
  if (!/^(mo|msub|msup|msubsup|munder|mover|munderover)$/.test(part.localName)) return;
  const op = part.localName === 'mo' ? part : part.firstElementChild;
  const symbol = op?.textContent;
  if (op?.localName === 'mo' && (symbol === '∑' || symbol === '∫')) return symbol;
}

function nary(node: Element, symbol: string, operand: MathComponent[]) {
  const tag = node.localName;
  const lower = tag.includes('sub') || tag.includes('under') ? node.children[1] : undefined;
  const upper =
    tag.includes('sup') || tag.includes('over') ? node.children[lower ? 2 : 1] : undefined;
  const props = [
    property('chr', symbol),
    property('limLoc', /under|over/.test(tag) ? 'undOvr' : 'subSup'),
  ];
  // 即使没有上下限，OMML 仍要求 sub、sup 和 e 三个参数按序出现。
  if (!lower) props.push(property('subHide', '1'));
  if (!upper) props.push(property('supHide', '1'));
  return element('nary', [
    element('naryPr', props),
    element('sub', lower ? convert(lower) : []),
    element('sup', upper ? convert(upper) : []),
    element('e', operand),
  ]);
}

function matrix(node: Element, rows: Element[]) {
  const width = rows[0]?.childElementCount;
  if (
    !width ||
    width > 64 ||
    rows.length > 64 ||
    /left|right/.test(node.getAttribute('columnalign') ?? '') ||
    node.hasAttribute('columnlines') ||
    node.hasAttribute('rowlines')
  )
    throw new Error('不支持的矩阵布局');
  const column = element('mcPr', [property('count', String(width)), property('mcJc', 'center')]);
  const props = element('mPr', [element('mcs', [element('mc', [column])])]);
  const body = rows.map((tr) => {
    if (tr.localName !== 'mtr' || tr.childElementCount !== width) throw new Error('矩阵列数不一致');
    return element(
      'mr',
      Array.from(tr.children, (cell) => element('e', convert(cell))),
    );
  });
  return element('m', [props, ...body]);
}
