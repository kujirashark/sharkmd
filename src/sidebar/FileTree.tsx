import { useEffect, useState, useCallback } from 'react';
import { ChevronRight, FilePlus2, FileText, Folder, FolderOpen, RefreshCw } from 'lucide-react';
import { tauri, type DirEntry } from '../tauri/client';
import { useT } from '../i18n/use-translation';
import { NewFileDialog } from '../components/NewFileDialog';

export interface FileTreeProps {
  /** The root working directory (immutable, set from settings/dialog). */
  rootPath: string;
  onOpen: (path: string) => void;
  /** Create a new .md file at the root. Receives the absolute path. */
  onCreate?: (path: string) => void;
  onChooseDir?: () => void;
  activePath?: string | null;
}

/**
 * Recursive tree view of .md files. Directories can be expanded/collapsed.
 * Each directory is lazy-loaded: contents are fetched only when first expanded.
 */
export function FileTree({ rootPath, onOpen, onCreate, onChooseDir, activePath }: FileTreeProps) {
  const t = useT();
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  const [creating, setCreating] = useState(false);

  return (
    <>
      <div className="sidebar-header">
        <span>{t('fileTree.header')}</span>
        {onChooseDir && <button className="icon-button" onClick={onChooseDir} title={t('welcome.folder')}><FolderOpen /></button>}
        {onCreate && (
          <button className="icon-button" onClick={() => setCreating(true)} title={t('fileTree.newFileTitle')}>
            <FilePlus2 />
          </button>
        )}
        <button className="icon-button" onClick={refresh} title={t('fileTree.refresh')}><RefreshCw /></button>
      </div>
      {onCreate && <NewFileDialog open={creating} directory={rootPath}
        onClose={() => setCreating(false)} onCreate={onCreate} />}
      <ul className="file-tree">
        <TreeNode path={rootPath} name={rootPath.split(/[\\/]/).pop() || rootPath} depth={0} onOpen={onOpen} refreshKey={refreshKey} activePath={activePath} />
      </ul>
    </>
  );
}

interface TreeNodeProps {
  path: string;
  name: string;
  depth: number;
  onOpen: (path: string) => void;
  refreshKey: number;
  activePath?: string | null;
}

function TreeNode({ path, name, depth, onOpen, refreshKey, activePath }: TreeNodeProps) {
  const t = useT();
  const [entries, setEntries] = useState<DirEntry[] | null>(null);
  const [expanded, setExpanded] = useState(depth < 1); // root auto-expanded
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    tauri.readDir(path)
      .then((items) => { if (!cancelled) { setEntries(items); setError(null); } })
      .catch((e) => {
        if (cancelled) return;
        const msg = (e && typeof e === 'object' && 'message' in e)
          ? String((e as { message: unknown }).message)
          : (typeof e === 'string' ? e : String(e));
        setError(msg);
      });
    return () => { cancelled = true; };
  }, [path, expanded, refreshKey]);

  const visible = (entries ?? []).filter((e) => {
    if (e.name.startsWith('.')) return false;
    return e.isDir || e.isMd;
  });
  const dirs = visible.filter((e) => e.isDir);
  const files = visible.filter((e) => e.isMd);

  const paddingLeft = 8 + depth * 14;

  return (
    <>
      <li>
        <button className="dir" style={{ paddingLeft }} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} title={path}>
          <ChevronRight size={14} />{expanded ? <FolderOpen /> : <Folder />}<span>{name}</span>
        </button>
      </li>
      {expanded && (
        <>
          {error && <li className="error" role="alert">{error}</li>}
          {entries === null && !error && (
            <li style={{ paddingLeft: paddingLeft + 14, color: 'var(--muted)', fontSize: 12 }}>{t('fileTree.loading')}</li>
          )}
          {dirs.map((d) => (
            <TreeNode key={d.path} path={d.path} name={d.name} depth={depth + 1} onOpen={onOpen} refreshKey={refreshKey} activePath={activePath} />
          ))}
          {files.map((f) => (
            <li key={f.path}>
              <button className="file" style={{ paddingLeft: paddingLeft + 20 }} aria-current={activePath === f.path ? 'page' : undefined}
                onClick={() => onOpen(f.path)} title={f.path}>
                <FileText /><span>{f.name}</span>
              </button>
            </li>
          ))}
          {entries !== null && !error && dirs.length === 0 && files.length === 0 && (
            <li style={{ paddingLeft: paddingLeft + 14, color: 'var(--muted)', fontSize: 12 }}>{t('fileTree.empty')}</li>
          )}
        </>
      )}
    </>
  );
}
