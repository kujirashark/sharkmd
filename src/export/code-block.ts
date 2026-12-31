import type { JSONContent } from '@tiptap/core';

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null;
let nextId = 0;

export function isMermaid(node: JSONContent): boolean {
  const language = node.attrs?.language;
  return (
    node.type === 'codeBlock' &&
    typeof language === 'string' &&
    language.toLowerCase() === 'mermaid'
  );
}

export function codeText(node: JSONContent): string {
  return node.text ?? (node.content ?? []).map(codeText).join('');
}

export async function renderMermaid(
  text: string,
  target: 'inline' | 'canvas' = 'inline',
): Promise<string | null> {
  // Mermaid 超过默认上限时会返回一张报错图，提前回退才能保留原稿。
  if (typeof document === 'undefined' || text.length > 50_000 || !text.trim()) return null;
  const container = document.createElement('div');
  container.style.cssText = 'position:fixed;left:-100000px;top:0;width:1200px;visibility:hidden';
  container.setAttribute('aria-hidden', 'true');
  document.body.append(container);
  try {
    if (!mermaidPromise) {
      mermaidPromise = import('mermaid').then(({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          theme: 'default',
          securityLevel: 'strict',
          fontFamily: 'inherit',
        });
        return mermaid;
      });
    }
    const mermaid = await mermaidPromise;
    // 画布不能导出含 HTML 标签的 SVG。把局部设置放在末尾，保留开头的 YAML，
    // 并覆盖图表已有的标签设置，不改变编辑器和 PDF 的渲染配置。
    const source = target === 'canvas' ? `${text}\n%%{init: {"htmlLabels": false}}%%` : text;
    const { svg } = await mermaid.render(`sharkmd-export-${++nextId}`, source, container);
    return svg;
  } catch {
    return null;
  } finally {
    // 语法错误时 Mermaid 也可能留下临时的错误图。
    container.remove();
  }
}
