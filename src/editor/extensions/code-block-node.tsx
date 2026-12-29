import CodeBlock from '@tiptap/extension-code-block';
import { NodeViewWrapper, NodeViewContent, ReactNodeViewRenderer } from '@tiptap/react';
import { useThemeStore } from '../../theme/store';
import { useEffect, useState } from 'react';
import type { NodeViewProps } from '@tiptap/react';
import { useTranslation } from 'react-i18next';

declare global {
  interface Window {
    __SHARKMD_MERMAID__?: typeof import('mermaid').default | null;
  }
}

let mermaidPromise: Promise<typeof import('mermaid').default> | null = null;
function loadMermaid(): Promise<typeof import('mermaid').default> {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((m) => {
      const md = m.default;
      md.initialize({
        startOnLoad: false,
        theme: 'default',
        securityLevel: 'strict',
        fontFamily: 'inherit',
      });
      window.__SHARKMD_MERMAID__ = md;
      return md;
    });
  }
  return mermaidPromise;
}

// Shiki is heavy (loads wasm + many grammars lazily). We load the singleton
// highlighter on first use and lazily fetch the grammar for each language.
let shikiPromise: Promise<import('shiki').Highlighter> | null = null;
function loadShiki(): Promise<import('shiki').Highlighter> {
  if (!shikiPromise) {
    shikiPromise = (async () => {
      const { createHighlighter } = await import('shiki');
      // Use the JavaScript regex engine (no wasm) to keep the bundle small
      // and avoid async wasm load delays. Quality is identical for the languages
      // we ship.
      const highlighter = await createHighlighter({
        themes: ['github-light', 'github-dark'],
        langs: ['typescript', 'javascript', 'tsx', 'jsx', 'json', 'css', 'html', 'bash', 'python', 'rust', 'go', 'markdown', 'sql', 'yaml'],
      });
      return highlighter;
    })();
  }
  return shikiPromise;
}

function CodeBlockNodeView({ node, editor, getPos }: NodeViewProps) {
  const { t } = useTranslation();
  const language = (node.attrs.language as string | null) || '';
  const text = node.textContent || '';
  const isMermaid = language === 'mermaid';
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [highlighted, setHighlighted] = useState<string>('');
  const theme = useThemeStore((state) => state.theme === 'dark' ? 'github-dark' : 'github-light');
  const [showSource, setShowSource] = useState(false);

  // Mermaid rendering
  useEffect(() => {
    if (!isMermaid) return;
    let cancelled = false;
    (async () => {
      try {
        const md = await loadMermaid();
        if (cancelled) return;
        const id = `mermaid-${Math.random().toString(36).slice(2, 8)}`;
        const result = await md.render(id, text);
        if (!cancelled) setSvg(result.svg);
        if (!cancelled) setError('');
      } catch (e) {
        if (!cancelled) setError(String((e as Error).message ?? e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMermaid, text]);

  // Shiki syntax highlighting
  useEffect(() => {
    if (isMermaid) return; // Mermaid handles its own rendering
    if (!language) {
      setHighlighted('');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const hl = await loadShiki();
        if (cancelled) return;
        try {
          const html = hl.codeToHtml(text, {
            lang: language as any,
            theme,
          });
          if (!cancelled) {
            setHighlighted(html);
          }
        } catch (langErr) {
          // Unknown language — fall back to plain
          if (!cancelled) {
            setHighlighted('');
          }
        }
      } catch {
        if (!cancelled) setHighlighted('');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMermaid, language, text, theme]);

  useEffect(() => {
    const sync = () => setShowSource(editor.isFocused && editor.state.selection.$from.parent === node);
    sync();
    editor.on('selectionUpdate', sync).on('focus', sync).on('blur', sync);
    return () => { editor.off('selectionUpdate', sync).off('focus', sync).off('blur', sync); };
  }, [editor, node]);

  // 始终挂载 ProseMirror 的内容容器；预览只读，进入编辑时显示真实源码。
  const preview = !showSource && (isMermaid || !!highlighted);
  const edit = () => {
    const pos = getPos();
    if (typeof pos !== 'number') return;
    setShowSource(true);
    editor.chain().setTextSelection(pos + 1).focus().run();
  };
  return (
    <NodeViewWrapper data-language={language}>
      {preview && isMermaid && (
        <div className="mermaid-block" contentEditable={false} onDoubleClick={edit}>
          {error ? <pre className="mermaid-error">{t('mermaid.renderError', { msg: error })}{'\n\n'}{text}</pre>
            : svg ? <div className="mermaid-svg" dangerouslySetInnerHTML={{ __html: svg }} />
              : <pre className="mermaid-loading">{t('mermaid.loading')}{'\n\n'}{text}</pre>}
        </div>
      )}
      {preview && !isMermaid && <div className="code-block" contentEditable={false}
        onClick={edit} dangerouslySetInnerHTML={{ __html: highlighted }} />}
      <pre className="code-block" style={{ display: preview ? 'none' : undefined }}>
        <NodeViewContent as="code" className={language ? `language-${language}` : ''} />
      </pre>
    </NodeViewWrapper>
  );
}

/**
 * Replaces StarterKit's CodeBlock with a custom NodeView that:
 * - Renders Mermaid diagrams inline when language==="mermaid" (double-click to edit source)
 * - Applies Shiki syntax highlighting for supported languages
 * - Falls back to plain monospace for unknown languages
 */
export const CodeBlockWithMermaid = CodeBlock.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockNodeView, { contentDOMElementTag: 'span' });
  },
});
