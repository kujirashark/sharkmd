import {
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  HeadingLevel,
  AlignmentType,
  LineRuleType,
  LevelFormat,
  type INumberingOptions,
  type IParagraphOptions,
  type ParagraphChild,
  WidthType,
  BorderStyle,
  UnderlineType,
  ShadingType,
  convertInchesToTwip,
} from 'docx';
import type { JSONContent } from '@tiptap/core';
import { codeText, isMermaid } from './code-block';
import { preparePictures, type DrawPicture } from './docx-media';
import { formulaRuns } from './docx-math';

export interface DocxExportOptions {
  title: string;
  author?: string;
  basePath?: string | null;
  theme?: 'github-light' | 'github-dark';
}

const bodyFont = { ascii: 'Calibri', hAnsi: 'Calibri', eastAsia: 'SimSun' };
const headingFont = { ...bodyFont, eastAsia: 'Microsoft YaHei' };

function headingStyle(level: number, size: number, before: number, color: string) {
  return {
    run: { font: headingFont, size, bold: true, color },
    paragraph: {
      outlineLevel: level - 1,
      keepNext: true,
      keepLines: true,
      spacing: { before, after: before / 2 },
    },
  };
}

/**
 * 将 TipTap 文档转换为 OOXML 格式的 Word 文件。
 * 公式和 Mermaid 图表无法转换时保留源码。
 */
export async function exportToDocx(doc: JSONContent, opts: DocxExportOptions): Promise<Blob> {
  const lists: OrderedLists = [];
  const draw = await preparePictures(doc, opts.basePath);
  const children = buildContent(doc.content ?? [], { lists, draw, width: 600 });
  const date = new Date().toISOString().slice(0, 10);
  const author = opts.author ?? 'sharkmd';

  const document = new Document({
    creator: author,
    title: opts.title,
    description: `Exported from sharkmd on ${date}`,
    numbering: { config: lists },
    styles: {
      default: {
        document: {
          run: { font: bodyFont, size: 22 },
          // 自动行距以 240 为一倍，遇到行内分数或图片时允许行高随内容增长。
          paragraph: { spacing: { line: 300, lineRule: LineRuleType.AUTO, after: 120 } },
        },
        heading1: headingStyle(1, 32, 240, '1F2937'),
        heading2: headingStyle(2, 26, 200, '374151'),
        heading3: headingStyle(3, 24, 160, '4B5563'),
        heading4: headingStyle(4, 23, 140, '4B5563'),
        heading5: headingStyle(5, 22, 120, '4B5563'),
        heading6: headingStyle(6, 22, 100, '4B5563'),
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(1),
              bottom: convertInchesToTwip(1),
              left: convertInchesToTwip(1),
              right: convertInchesToTwip(1),
            },
          },
        },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `${author} · ${date}`,
                italics: true,
                color: '6B7280',
                size: 18,
              }),
            ],
            spacing: { after: 200 },
            border: { bottom: { color: 'E5E7EB', space: 4, style: BorderStyle.SINGLE, size: 6 } },
          }),
          ...children,
        ],
      },
    ],
  });

  return await Packer.toBlob(document);
}

// ──────────────────────────────────────────────────────────────────────────
// Block-level
// ──────────────────────────────────────────────────────────────────────────

type DocxBlock = IParagraphOptions | Table;
type OrderedLists = Array<INumberingOptions['config'][number]>;
interface Layout {
  lists: OrderedLists;
  draw: DrawPicture;
  width: number;
  inCell?: boolean;
}

// Word 以 twip 计量缩进，图片按 96 dpi 计量，即 1 像素为 15 twip。
function inset(layout: Layout, twips: number): Layout {
  return { ...layout, width: Math.max(1, Math.floor(layout.width - twips / 15)) };
}

// 先合并引用、列表等段落样式，最后再创建 Paragraph，避免重建实例时丢掉正文。
function buildContent(nodes: JSONContent[], layout: Layout): (Paragraph | Table)[] {
  return nodes
    .flatMap((node) => buildBlock(node, layout))
    .map((block) => {
      if (block instanceof Table) return block;
      // 单元格上下留白由表格控制，不叠加正文的段后间距。
      if (layout.inCell)
        return new Paragraph({ ...block, spacing: { after: 0, ...block.spacing } });
      return new Paragraph(block);
    });
}

function quoteBlock(block: DocxBlock): DocxBlock {
  if (block instanceof Table) return block;
  const list = block.bullet ?? block.numbering;
  const left = block.indent?.left ?? (list ? LIST_INDENT * (list.level + 1) : 0);
  return {
    ...block,
    indent: { ...block.indent, left: Number(left) + convertInchesToTwip(0.4) },
    border: {
      ...block.border,
      left: { color: '9CA3AF', space: 8, style: BorderStyle.SINGLE, size: 18 },
    },
  };
}

function buildBlock(node: JSONContent, layout: Layout, level = 0): DocxBlock[] {
  switch (node.type) {
    case 'paragraph':
      return [{ children: buildInlineChildren(node.content ?? [], layout) }];
    case 'heading': {
      const level = (node.attrs as any)?.level ?? 1;
      const headingLevel =
        level === 1
          ? HeadingLevel.HEADING_1
          : level === 2
            ? HeadingLevel.HEADING_2
            : level === 3
              ? HeadingLevel.HEADING_3
              : level === 4
                ? HeadingLevel.HEADING_4
                : level === 5
                  ? HeadingLevel.HEADING_5
                  : HeadingLevel.HEADING_6;
      return [{ heading: headingLevel, children: buildInlineChildren(node.content ?? [], layout) }];
    }
    case 'blockquote':
      return (node.content ?? [])
        .flatMap((c) => buildBlock(c, inset(layout, convertInchesToTwip(0.4)), level))
        .map(quoteBlock);
    case 'codeBlock': {
      const mermaid = isMermaid(node);
      const picture = mermaid && layout.draw(node, layout.width);
      if (picture) return [{ children: [picture], alignment: AlignmentType.CENTER }];
      const lines = codeText(node).split(/\r\n?|\n/);
      if (mermaid) lines.unshift('[Mermaid 图表未能嵌入，以下为源码]');
      return [
        {
          // Word 会把文本里的换行符当作空格，必须显式写入 w:br。
          children: lines.map(
            (text, i) =>
              new TextRun({
                text,
                break: i === 0 ? undefined : 1,
                font: 'Consolas',
                size: mermaid ? 18 : 20,
                color: mermaid ? '6B7280' : undefined,
              }),
          ),
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: mermaid ? 'F3F4F6' : 'F6F8FA' },
          border: borderAround(mermaid ? 'D1D5DB' : 'E5E7EB'),
        },
      ];
    }
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return buildList(node, layout, level);
    case 'horizontalRule':
      return [
        {
          children: [new TextRun({ text: '' })],
          border: { bottom: { color: '9CA3AF', space: 1, style: BorderStyle.SINGLE, size: 6 } },
        },
      ];
    case 'image': {
      return [{ children: buildInlineChildren([node], layout), alignment: AlignmentType.CENTER }];
    }
    case 'mathDisplay': {
      return [
        {
          alignment: AlignmentType.CENTER,
          children: formulaRuns(node.attrs?.latex ?? '', true),
        },
      ];
    }
    case 'table':
      return [buildTable(node, layout)];
    default:
      return [];
  }
}

const LIST_LEVELS = 9;
const LIST_INDENT = convertInchesToTwip(0.5);
const LIST_HANGING = convertInchesToTwip(0.25);

function registerOrderedList(node: JSONContent, lists: OrderedLists, level: number) {
  const raw = Number(node.attrs?.start ?? node.attrs?.order ?? 1);
  const start = Number.isSafeInteger(raw) && raw >= 0 ? raw : 1;
  // WPS 会把共用同一定义的嵌套列表连续计数，因此每组使用独立定义。
  const reference = `sharkmd-decimal-${lists.length}`;
  lists.push({
    reference,
    levels: Array.from({ length: level + 1 }, (_, index) => ({
      level: index,
      start: index === level ? start : 1,
      format: LevelFormat.DECIMAL,
      text: `%${index + 1}.`,
      alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: LIST_INDENT * (index + 1), hanging: LIST_HANGING } } },
    })),
  });
  return { reference, level };
}

function buildList(node: JSONContent, layout: Layout, level: number): DocxBlock[] {
  const numbering =
    node.type === 'orderedList' ? registerOrderedList(node, layout.lists, level) : undefined;
  const inner = inset(layout, LIST_INDENT);
  const left = LIST_INDENT * (level + 1);
  const out: DocxBlock[] = [];
  for (const item of node.content ?? []) {
    if (item.type !== 'listItem' && item.type !== 'taskItem') continue;
    const task = item.type === 'taskItem' || typeof item.attrs?.checked === 'boolean';
    const blocks = item.content ?? [];
    const first = blocks[0]?.type === 'paragraph' ? blocks[0] : undefined;
    const children = buildInlineChildren(first?.content ?? [], inner);
    if (task) {
      children.unshift(
        new TextRun({
          text: item.attrs?.checked ? '☑ ' : '☐ ',
          font: 'Segoe UI Symbol',
          bold: true,
        }),
      );
    }
    const marker = numbering
      ? { numbering }
      : task
        ? { indent: { left, hanging: LIST_HANGING } }
        : { bullet: { level } };
    out.push({ children, ...marker });

    // 只有首段带标记，续段对齐正文。Word 最多支持九级列表。
    for (const block of blocks.slice(first ? 1 : 0)) {
      if (block.type === 'paragraph') {
        out.push({ children: buildInlineChildren(block.content ?? [], inner), indent: { left } });
      } else {
        out.push(...buildBlock(block, inner, Math.min(level + 1, LIST_LEVELS - 1)));
      }
    }
  }
  return out;
}

function buildTable(node: JSONContent, layout: Layout): Table {
  const widths = inferColumnWidths(node);
  const rows: TableRow[] = [];
  for (const row of node.content ?? []) {
    if (row.type !== 'tableRow') continue;
    const cells: TableCell[] = [];
    for (const cell of row.content ?? []) {
      const isHeader = cell.type === 'tableHeader';
      const width = widths[cells.length] ?? 2000;
      const cellLayout = {
        ...layout,
        inCell: true,
        width: Math.min(layout.width, Math.floor(width / 15)),
      };
      const inner = buildContent(cell.content ?? [], inset(cellLayout, 240));
      cells.push(
        new TableCell({
          children: inner.length ? inner : [new Paragraph({ children: [new TextRun('')] })],
          shading: isHeader
            ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' }
            : undefined,
          width: { size: width, type: WidthType.DXA },
        }),
      );
    }
    const header = rows.length === 0 && row.content?.every((cell) => cell.type === 'tableHeader');
    rows.push(new TableRow({ children: cells, tableHeader: header || undefined, cantSplit: true }));
  }
  return new Table({
    rows,
    width: { size: 100, type: WidthType.PERCENTAGE },
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
    },
  });
}

function inferColumnWidths(tableNode: JSONContent): number[] {
  const firstRow = (tableNode.content ?? []).find((n) => n.type === 'tableRow');
  const n = firstRow?.content?.length ?? 1;
  const total = 9000;
  const each = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - each * (n - 1) : each));
}

// ──────────────────────────────────────────────────────────────────────────
// Inline children
// ──────────────────────────────────────────────────────────────────────────

function externalLink(node: JSONContent): string | undefined {
  const href = node.marks?.find((m) => m.type === 'link')?.attrs?.href;
  if (typeof href !== 'string' || !/^(https?:\/\/|mailto:)/i.test(href)) return;
  try {
    const url = new URL(href);
    if (url.username || url.password || (url.protocol === 'mailto:' && !url.pathname)) return;
    return url.href;
  } catch {
    return;
  }
}

function buildInlineChildren(content: JSONContent[], layout: Layout): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  let group: { link: string; children: ParagraphChild[] } | undefined;
  for (const node of content) {
    // 加粗、斜体等会把一条链接拆成多个文本节点，Word 中仍应是一个可点击的范围。
    const link = externalLink(node);
    if (link !== group?.link) {
      if (group) out.push(new ExternalHyperlink(group));
      group = link ? { link, children: [] } : undefined;
    }
    const runs = group?.children ?? out;
    if (node.type === 'text') {
      runs.push(buildTextRun(node, !!link));
    } else if (node.type === 'hardBreak') {
      runs.push(new TextRun({ break: 1 }));
    } else if (node.type === 'mathInline') {
      runs.push(...formulaRuns(node.attrs?.latex ?? '', false));
    } else if (node.type === 'image') {
      const alt = node.attrs?.alt || '无描述';
      runs.push(
        layout.draw(node, layout.width) ??
          new TextRun({ text: `[图片: ${alt}]`, italics: true, color: '6B7280' }),
      );
    }
    // unknown → fall through silently
  }
  if (group) out.push(new ExternalHyperlink(group));
  return out;
}

function buildTextRun(node: JSONContent, linked: boolean): TextRun {
  const marks = node.marks ?? [];
  const text = node.text ?? '';
  const props: Record<string, any> = { text };
  for (const m of marks) {
    switch (m.type) {
      case 'bold':
        props.bold = true;
        break;
      case 'italic':
        props.italics = true;
        break;
      case 'strike':
        props.strike = true;
        break;
      case 'code':
        props.font = 'Consolas';
        props.size = 20;
        props.shading = { type: ShadingType.CLEAR, color: 'auto', fill: 'F3F4F6' };
        break;
      case 'link':
        if (!linked) break;
        props.color = '0563C1';
        props.underline = { type: UnderlineType.SINGLE, color: '0563C1' };
        break;
    }
  }
  return new TextRun(props);
}

// ──────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────

function borderAround(color: string) {
  return {
    top: { style: BorderStyle.SINGLE, size: 4, color },
    bottom: { style: BorderStyle.SINGLE, size: 4, color },
    left: { style: BorderStyle.SINGLE, size: 4, color },
    right: { style: BorderStyle.SINGLE, size: 4, color },
  };
}

/**
 * Convenience: convert a Blob to a Uint8Array suitable for tauri.saveFile.
 * Tauri's fs API also accepts string; for binary, pass the bytes.
 */
export async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}
