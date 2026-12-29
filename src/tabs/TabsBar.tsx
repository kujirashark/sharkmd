import { useEffect, useRef } from 'react';
import { FileText, Plus, Search, X } from 'lucide-react';
import { useTabsStore } from './store';
import { useT } from '../i18n/use-translation';

export function TabsBar({ onClose, onNew, onFind }: { onClose: (id: string) => void; onNew: () => void; onFind: () => void }) {
  const translate = useT();
  const tabs = useTabsStore((s) => s.tabs);
  const activeId = useTabsStore((s) => s.activeId);
  const setActive = useTabsStore((s) => s.setActive);
  const barRef = useRef<HTMLDivElement>(null);

  // When active tab changes, scroll it into view (so user always sees
  // which file they're in, even with many tabs)
  useEffect(() => {
    if (!barRef.current || !activeId) return;
    const el = barRef.current.querySelector(`[data-tab-id="${activeId}"]`) as HTMLElement | null;
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [activeId]);

  return (
    <div className="tab-row">
      <div className="tabs-bar" role="tablist" ref={barRef}>
      {tabs.map((t) => (
        <div
          key={t.id}
          data-tab-id={t.id}
          className={`tab ${t.id === activeId ? 'active' : ''} ${t.dirty ? 'dirty' : ''}`}
          role="tab"
          title={t.path}
          tabIndex={0}
          aria-selected={t.id === activeId}
          onKeyDown={(e) => {
            if (e.currentTarget !== e.target || !['Enter', ' '].includes(e.key)) return;
            e.preventDefault();
            setActive(t.id);
          }}
          onClick={() => setActive(t.id)}
        >
          <FileText size={15} />
          <span className="title">{t.title}</span>
          <button
            className="close"
            onClick={(e) => {
              e.stopPropagation();
              onClose(t.id);
            }}
            aria-label={translate('menu.file.closeTab')}
            title={translate('menu.file.closeTab')}
          ><X size={14} /></button>
        </div>
      ))}
      </div>
      <button className="icon-button" title={translate('menu.file.new')} onClick={onNew}><Plus /></button>
      <button className="icon-button" title={translate('menu.view.find')} onClick={onFind}><Search /></button>
    </div>
  );
}
