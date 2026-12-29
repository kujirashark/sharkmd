import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { useT } from '../i18n/use-translation';

export interface FindBarProps {
  editor: Editor | null;
  open: boolean;
  onClose: () => void;
}

interface Match { from: number; to: number }

function search(doc: Node | undefined, query: string, regex: boolean, caseSensitive: boolean) {
  const matches: Match[] = [];
  if (!doc || !query) return { matches, error: '' };
  let re: RegExp;
  try {
    const pattern = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    re = new RegExp(pattern, caseSensitive ? 'gu' : 'giu');
  } catch (error) {
    return { matches, error: (error as Error).message };
  }
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // 相邻文本可能因粗体、链接等标记而分段；遇到图片、公式等节点才断开。
    let text = '';
    let start = pos + 1;
    const collect = () => {
      if (!text) return;
      for (const m of text.matchAll(re)) {
        if (!m[0]) continue;
        const from = start + m.index!;
        matches.push({ from, to: from + m[0].length });
      }
      text = '';
    };
    node.forEach((child, offset) => {
      if (child.isText) {
        if (!text) start = pos + 1 + offset;
        text += child.text;
      } else collect();
    });
    collect();
    return false;
  });
  return { matches, error: '' };
}

export function FindBar({ editor, open, onClose }: FindBarProps) {
  const t = useT();
  const [query, setQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [index, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const subscribe = useCallback((notify: () => void) => {
    if (!editor || !open || !query) return () => {};
    editor.on('transaction', notify);
    return () => { editor.off('transaction', notify); };
  }, [editor, open, query]);
  const doc = useSyncExternalStore(subscribe, () => open && query ? editor?.state.doc : undefined);
  const { matches, error: regexError } = useMemo(() => search(doc, query, useRegex, caseSensitive),
    [doc, query, useRegex, caseSensitive]);
  const activeIdx = Math.min(index, Math.max(0, matches.length - 1));

  // Focus input when opened
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else {
      setQuery('');
      setReplaceText('');
    }
  }, [open]);

  useEffect(() => { setActiveIdx(0); }, [query, editor, useRegex, caseSensitive]);

  // Scroll active match into view
  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.isFocused || doc !== editor.state.doc) return;
    const m = matches[activeIdx];
    if (!m) return;
    editor.commands.setTextSelection({ from: m.from, to: m.to });
    const { node } = editor.view.domAtPos(m.from);
    const element = node instanceof HTMLElement ? node : node.parentElement;
    element?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIdx, matches, editor, doc]);

  if (!open) return null;

  const replace = () => {
    if (!editor || matches.length === 0 || editor.state.doc !== doc) return;
    const m = matches[activeIdx];
    editor.view.dispatch(editor.state.tr.insertText(replaceText, m.from, m.to));
  };

  const replaceAll = () => {
    if (!editor || matches.length === 0 || editor.state.doc !== doc) return;
    const tr = editor.state.tr;
    for (let i = matches.length - 1; i >= 0; i--) tr.insertText(replaceText, matches[i].from, matches[i].to);
    editor.view.dispatch(tr);
  };

  return (
    <div className="findbar" onKeyDown={(e) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        if (matches.length) setActiveIdx((activeIdx + (e.shiftKey ? -1 : 1) + matches.length) % matches.length);
      } else if (e.altKey && e.key.toLowerCase() === 'r') setUseRegex((v) => !v);
      else if (e.altKey && e.key.toLowerCase() === 'c') setCaseSensitive((v) => !v);
    }}>
      <div className="findbar-row">
        <input
          ref={inputRef}
          type="text"
          placeholder={useRegex ? t('find.regexPlaceholder') : t('find.placeholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="findbar-input"
          style={regexError ? { borderColor: '#d33' } : undefined}
        />
        <span className="findbar-count">
          {regexError ? t('find.regexErrorPrefix') + regexError
            : query ? (matches.length === 0 ? t('find.noMatch') : t('find.matchCount', { idx: activeIdx + 1, total: matches.length }))
            : ''}
        </span>
        <button
          onClick={() => setUseRegex((v) => !v)}
          title={t('find.regex')}
          className="findbar-toggle"
          data-active={useRegex}
        >.*</button>
        <button
          onClick={() => setCaseSensitive((v) => !v)}
          title={t('find.caseSensitive')}
          className="findbar-toggle"
          data-active={caseSensitive}
        >Aa</button>
        <button onClick={() => setActiveIdx((activeIdx - 1 + matches.length) % matches.length)} disabled={!matches.length} title={t('find.prev')}>↑</button>
        <button onClick={() => setActiveIdx((activeIdx + 1) % matches.length)} disabled={!matches.length} title={t('find.next')}>↓</button>
        <button onClick={() => setShowReplace((v) => !v)} title={t('find.toggleReplace')}>{showReplace ? '⌃' : '⌄'}</button>
        <button onClick={onClose} title={t('find.close')} className="findbar-close">×</button>
      </div>
      {showReplace && (
        <div className="findbar-row">
          <input
            type="text"
            placeholder={t('find.replace')}
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            className="findbar-input"
          />
          <button onClick={replace} disabled={!matches.length} className="findbar-replace-btn">{t('find.replaceOne')}</button>
          <button onClick={replaceAll} disabled={!matches.length} className="findbar-replace-btn">{t('find.replaceAll')}</button>
        </div>
      )}
    </div>
  );
}
