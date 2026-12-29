import katex from 'katex';
import 'katex/dist/katex.min.css';
import { createHighlighter, type Highlighter } from 'shiki';
import type { JSONContent } from '@tiptap/core';
import { tauri } from '../tauri/client';

let highlighterPromise: Promise<Highlighter> | null = null;
function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: ['github-light', 'github-dark'],
      langs: ['typescript', 'javascript', 'tsx', 'jsx', 'json', 'css', 'html', 'bash', 'python', 'rust', 'go', 'markdown', 'sql', 'yaml'],
    });
  }
  return highlighterPromise;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function renderInline(node: JSONContent): string {
  if (node.type === 'text') {
    let html = escapeHtml(node.text ?? '');
    const marks = node.marks ?? [];
    // Apply marks outside-in
    for (const m of marks) {
      if (m.type === 'bold') html = `<strong>${html}</strong>`;
      else if (m.type === 'italic') html = `<em>${html}</em>`;
      else if (m.type === 'strike') html = `<s>${html}</s>`;
      else if (m.type === 'code') html = `<code>${html}</code>`;
      else if (m.type === 'link') {
        const href = (m.attrs as any)?.href ?? '#';
        const title = (m.attrs as any)?.title as string | null;
        html = `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}>${html}</a>`;
      }
    }
    return html;
  }
  if (node.type === 'hardBreak') return '<br/>';
  if (node.type === 'mathInline') {
    const latex = (node.attrs as any)?.latex ?? '';
    try {
      return katex.renderToString(latex, { throwOnError: false, output: 'html' });
    } catch (e) {
      return `<code class="math-error">${escapeHtml(latex)}</code>`;
    }
  }
  if (node.type === 'image') {
    const src = (node.attrs as any)?.src ?? '';
    const alt = (node.attrs as any)?.alt ?? '';
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"/>`;
  }
  return '';
}

function getText(node: JSONContent): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.text) return node.text;
  return (node.content ?? []).map(getText).join('');
}

async function renderCodeBlock(text: string, language: string | null, theme: 'github-light' | 'github-dark'): Promise<string> {
  if (!language || language === 'mermaid') {
    return `<pre><code class="language-${escapeHtml(language ?? '')}">${escapeHtml(text)}</code></pre>`;
  }
  try {
    const hl = await getHighlighter();
    return hl.codeToHtml(text, { lang: language as any, theme });
  } catch {
    return `<pre><code class="language-${escapeHtml(language)}">${escapeHtml(text)}</code></pre>`;
  }
}

async function renderBlock(node: JSONContent, theme: 'github-light' | 'github-dark'): Promise<string> {
  switch (node.type) {
    case 'paragraph': {
      const content = (node.content ?? []).map((c) => renderInline(c)).join('');
      return `<p>${content || '<br/>'}</p>`;
    }
    case 'heading': {
      const level = (node.attrs as any)?.level ?? 1;
      const content = (node.content ?? []).map((c) => renderInline(c)).join('');
      return `<h${level}>${content}</h${level}>`;
    }
    case 'blockquote': {
      const inner = await Promise.all((node.content ?? []).map((c) => renderBlock(c, theme)));
      return `<blockquote>${inner.join('')}</blockquote>`;
    }
    case 'codeBlock': {
      const language = (node.attrs as any)?.language ?? null;
      const text = getText(node);
      // For mermaid in exported HTML, include the raw text in a <pre> with class
      // so users can render it client-side (no mermaid runtime in pure HTML).
      if (language === 'mermaid') {
        return `<pre class="mermaid">${escapeHtml(text)}</pre>`;
      }
      return await renderCodeBlock(text, language, theme);
    }
    case 'bulletList':
    case 'taskList':
    case 'orderedList': {
      const tag = node.type === 'orderedList' ? 'ol' : 'ul';
      const start = Number(node.attrs?.start ?? node.attrs?.order ?? 1);
      const items = await Promise.all(
        (node.content ?? []).map(async (li) => {
          if (li.type === 'taskItem' || typeof li.attrs?.checked === 'boolean') {
            const checked = (li.attrs as any)?.checked ? 'checked' : '';
            const inner = await Promise.all((li.content ?? []).map((c) => renderBlock(c, theme)));
            return `<li><input type="checkbox" disabled ${checked}/> ${inner.join('')}</li>`;
          }
          const inner = await Promise.all((li.content ?? []).map((c) => renderBlock(c, theme)));
          return `<li>${inner.join('')}</li>`;
        })
      );
      const attr = tag === 'ol' && Number.isInteger(start) && start !== 1 ? ` start="${start}"` : '';
      return `<${tag}${attr}>${items.join('')}</${tag}>`;
    }
    case 'horizontalRule':
      return '<hr/>';
    case 'image': {
      const src = (node.attrs as any)?.src ?? '';
      const alt = (node.attrs as any)?.alt ?? '';
      return `<p><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"/></p>`;
    }
    case 'mathDisplay': {
      const latex = (node.attrs as any)?.latex ?? '';
      try {
        return `<div class="math-display">${katex.renderToString(latex, { displayMode: true, throwOnError: false, output: 'html' })}</div>`;
      } catch (e) {
        return `<pre class="math-error">${escapeHtml(latex)}</pre>`;
      }
    }
    case 'table': {
      const rows = await Promise.all(
        (node.content ?? []).map(async (row) => {
          if (row.type !== 'tableRow') return '';
          const cells = await Promise.all(
            (row.content ?? []).map(async (cell) => {
              const inner = await Promise.all((cell.content ?? []).map((c) => renderBlock(c, theme)));
              const tag = cell.type === 'tableHeader' ? 'th' : 'td';
              return `<${tag}>${inner.join('')}</${tag}>`;
            })
          );
          return `<tr>${cells.join('')}</tr>`;
        })
      );
      return `<table>${rows.join('')}</table>`;
    }
    default:
      return '';
  }
}

export interface ExportOptions {
  title: string;
  author?: string;
  theme?: 'github-light' | 'github-dark';
}

/**
 * Convert a TipTap JSONContent document to a full standalone HTML string.
 * Includes KaTeX CSS + Shiki inline styles so the file renders identically
 * to the editor when opened in a browser.
 */
export async function exportToHTML(doc: JSONContent, opts: ExportOptions): Promise<string> {
  const theme = opts.theme ?? 'github-light';
  const body = (await Promise.all(
    (doc.content ?? []).map((c) => renderBlock(c, theme))
  )).join('\n');
  const date = new Date().toISOString().slice(0, 10);
  return `<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="utf-8">
<title>${escapeHtml(opts.title)}</title>
<style>
:root { color-scheme: ${theme === 'github-dark' ? 'dark' : 'light'}; }
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.6; max-width: 820px; margin: 40px auto; padding: 0 20px; color: ${theme === 'github-dark' ? '#e5e7eb' : '#1a1a1a'}; background: ${theme === 'github-dark' ? '#1a1a1a' : '#fff'}; }
h1, h2, h3, h4 { line-height: 1.25; margin-top: 1.6em; }
h1 { font-size: 1.9em; border-bottom: 1px solid ${theme === 'github-dark' ? '#374151' : '#e5e7eb'}; padding-bottom: .3em; }
h2 { font-size: 1.45em; border-bottom: 1px solid ${theme === 'github-dark' ? '#374151' : '#e5e7eb'}; padding-bottom: .2em; }
code { font-family: "JetBrains Mono", Consolas, Menlo, monospace; background: ${theme === 'github-dark' ? '#2a2a2a' : '#f3f4f6'}; padding: 1px 5px; border-radius: 3px; font-size: 90%; }
pre { background: ${theme === 'github-dark' ? '#0d1117' : '#f6f8fa'}; padding: 12px; border-radius: 6px; overflow-x: auto; }
pre code { background: none; padding: 0; font-size: 13px; }
blockquote { border-left: 4px solid ${theme === 'github-dark' ? '#4b5563' : '#d1d5db'}; padding-left: 1em; color: ${theme === 'github-dark' ? '#9ca3af' : '#6b7280'}; margin: 1em 0; }
table { border-collapse: collapse; margin: 1em 0; }
th, td { border: 1px solid ${theme === 'github-dark' ? '#374151' : '#d1d5db'}; padding: 6px 12px; }
hr { border: none; border-top: 1px solid ${theme === 'github-dark' ? '#374151' : '#e5e7eb'}; margin: 2em 0; }
.math-display { text-align: center; margin: 1em 0; }
img { max-width: 100%; }
.meta { color: ${theme === 'github-dark' ? '#9ca3af' : '#6b7280'}; font-size: 13px; border-bottom: 1px solid ${theme === 'github-dark' ? '#374151' : '#e5e7eb'}; padding-bottom: 1em; margin-bottom: 2em; }
input[type="checkbox"] { margin-right: 6px; }
</style>
</head>
<body>
<div class="meta">${escapeHtml(opts.author ?? 'sharkmd')} · ${date}</div>
${body}
</body>
</html>`;
}

/**
 * Render the document as PDF using the WebView2 native PrintToPdf pipeline.
 *
 * Strategy:
 *   1. Force the print-optimized light theme: WebView2 PrintToPdf does NOT
 *      print background colors by default, so dark-theme text (light gray)
 *      would be unreadable on the white page. PDF is a submission artifact —
 *      light "print manuscript" is the correct semantics anyway.
 *   2. Inject a normal-flow iframe (NOT fixed/100vh) sized to the full content
 *      scrollHeight, so WebView2 paginates the entire document instead of
 *      capturing only the viewport (which produced single-page exports).
 *   3. Wait for iframe.onload + layout settle, call `print_to_pdf(path)`.
 *   4. Remove the injected host and restore the app DOM.
 */
export async function exportToPDF(doc: JSONContent, opts: ExportOptions, destPath: string): Promise<void> {
  const html = await exportToHTML(doc, { ...opts, theme: 'github-light' });

  // Host in normal document flow so its height extends the printable page.
  const host = document.createElement('div');
  host.className = 'pdf-print-host';
  host.style.cssText = 'position:static;width:100%;background:#fff;';

  // Hide every app element while printing, keep only the host in flow.
  const style = document.createElement('style');
  style.id = 'pdf-print-style';
  style.textContent =
    'body > *:not(.pdf-print-host){display:none !important}' +
    'html,body{overflow:visible !important;height:auto !important}' +
    // Hide scrollbars: the oversized print host makes the page scrollable,
    // and WebView2 PrintToPdf would capture the scrollbar into the PDF.
    '*{scrollbar-width:none !important;-ms-overflow-style:none !important}' +
    '*::-webkit-scrollbar{display:none !important;width:0 !important;height:0 !important}';

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'display:block;width:100%;border:0;background:#fff;';
  iframe.srcdoc = html;
  host.appendChild(iframe);

  const prevHtmlOverflow = document.documentElement.style.overflow;
  const prevBodyOverflow = document.body.style.overflow;
  document.head.appendChild(style);
  document.body.appendChild(host);
  document.documentElement.style.overflow = 'visible';
  document.body.style.overflow = 'visible';

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        // Size the iframe to the full content height so PrintToPdf paginates
        // everything. Extra delay lets KaTeX/Shiki layout settle.
        try {
          const idoc = iframe.contentDocument;
          const h = Math.max(
            idoc?.documentElement?.scrollHeight ?? 0,
            idoc?.body?.scrollHeight ?? 0,
          );
          iframe.style.height = `${Math.max(h, 1000)}px`;
        } catch {
          iframe.style.height = '4000px';
        }
        setTimeout(resolve, 150);
      };
      const onError = () => {
        if (settled) return;
        settled = true;
        reject(new Error('打印预览 iframe 加载失败'));
      };
      iframe.addEventListener('load', finish);
      iframe.addEventListener('error', onError);
      // Hard timeout fallback.
      setTimeout(finish, 10000);
    });

    await tauri.printToPdf(destPath);
  } finally {
    iframe.remove();
    host.remove();
    style.remove();
    document.documentElement.style.overflow = prevHtmlOverflow;
    document.body.style.overflow = prevBodyOverflow;
  }
}
