import type { RefObject } from 'react';
import { Files, FolderOpen, Images, ListTree, Search, SpellCheck } from 'lucide-react';
import type { Editor } from '@tiptap/core';
import type { Misspell } from '../editor/extensions/spell-check/scan';
import { FileTree } from '../sidebar/FileTree';
import { Outline, type Heading } from '../sidebar/Outline';
import { AssetsPanel } from '../sidebar/AssetsPanel';
import { SearchPanel, type SearchPanelHandle } from '../sidebar/SearchPanel';
import { SpellPanel } from '../sidebar/SpellPanel';
import { useT } from '../i18n/use-translation';

export type SidebarTab = 'files' | 'outline' | 'assets' | 'search' | 'spell';

export interface SidebarTabsProps {
  active: SidebarTab;
  onChange: (tab: SidebarTab) => void;
  rootPath: string;
  headings: Heading[];
  onOpen: (path: string, jumpTo?: { line: number; col: number }) => void;
  onCreate?: (path: string) => void;
  onChooseDir: () => void;
  onOutlineClick?: (heading: Heading, index: number) => void;
  activeFilePath: string | null;
  onInsertAsset: (src: string, alt: string) => void;
  /**
   * Imperative ref for the SearchPanel. The parent owns this ref
   * (`useRef<SearchPanelHandle>(null)`) and uses it from the
   * Ctrl+Shift+F shortcut to focus the search input after switching
   * to the search tab.
   */
  searchPanelRef: RefObject<SearchPanelHandle>;
  /**
   * Live misspell list for the SpellPanel tab. Read from the active
   * editor's storage.spellCheck.misspellings by AppLayout.
   */
  editor: Editor | null;
  misspellings: Misspell[];
}

export function SidebarTabs({
  active, onChange, rootPath, headings, onOpen, onCreate, onChooseDir, onOutlineClick,
  activeFilePath, onInsertAsset, searchPanelRef, editor, misspellings,
}: SidebarTabsProps) {
  const t = useT();
  const icons = { files: Files, outline: ListTree, assets: Images, search: Search, spell: SpellCheck };
  return (
    <>
      <div className="sidebar-tabs">
        {(Object.keys(icons) as SidebarTab[]).map((key) => {
          const Icon = icons[key];
          return <button key={key} className="sidebar-tab icon-button" aria-pressed={active === key}
            title={t(`sidebar.${key}`)} onClick={() => onChange(key)}><Icon /></button>;
        })}
      </div>
      <div className="sidebar-content">
      {active !== 'files' && active !== 'outline' && <div className="sidebar-header">{t(`sidebar.${active}`)}</div>}
      {!rootPath && (active === 'files' || active === 'search') && (
        <div className="empty"><FolderOpen size={26} /><p>{t('sidebar.emptyHint')}</p>
          <button className="text-button" onClick={onChooseDir}>{t('welcome.folder')}</button>
        </div>
      )}
      {rootPath && active === 'files' && (
        <FileTree key={rootPath} rootPath={rootPath} onOpen={onOpen} onCreate={onCreate} onChooseDir={onChooseDir} activePath={activeFilePath} />
      )}
      {active === 'outline' && (
        <Outline headings={headings} onItemClick={onOutlineClick} />
      )}
      {active === 'assets' && (
        <AssetsPanel filePath={activeFilePath} onInsert={onInsertAsset} />
      )}
      {rootPath && active === 'search' && (
        <SearchPanel rootPath={rootPath} onOpen={onOpen} ref={searchPanelRef} />
      )}
      {active === 'spell' && (
        <SpellPanel editor={editor} misspellings={misspellings} />
      )}
      </div>
    </>
  );
}
