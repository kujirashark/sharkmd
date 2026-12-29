import { useEffect, useState } from 'react';
import { save } from '@tauri-apps/plugin-dialog';
import { tauri, errorMessage, type DraftEntry, type TextFormat } from '../tauri/client';
import { useT } from '../i18n/use-translation';
import { useTabsStore } from '../tabs/store';
import type { JSONContent } from '@tiptap/core';

/**
 * Shown at startup when one or more drafts (autosave snapshots) exist
 * on disk. Each row has Restore (re-open the tab from the snapshot)
 * and Discard (delete the snapshot). The dialog can also be closed
 * without touching drafts — drafts stay on disk for the next session.
 *
 * v0.3 addition: Restore button. v0.2 only had Discard + Close because
 * the frontend had no read_draft API; the Rust side stored the JSON
 * but the UI couldn't fetch it.
 */
export function RecoveryDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [drafts, setDrafts] = useState<DraftEntry[]>([]);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    tauri.listDrafts().then(setDrafts).catch(() => setDrafts([]));
  }, []);

  const hide = (id: string) => setDrafts((items) => items.filter((d) => d.fileId !== id));

  const handleRestore = async (fileId: string) => {
    setRestoring(fileId);
    setError(null);
    try {
      const payload = await tauri.readDraft(fileId);
      const { format, ...content }: JSONContent & { format?: TextFormat } = JSON.parse(payload.json || '{}');
      if (content?.type !== 'doc' || !Array.isArray(content.content)) throw new Error(t('recovery.invalid'));
      const path = payload.path || await save({ defaultPath: 'untitled.md', filters: [{ name: 'Markdown', extensions: ['md'] }] });
      if (!path) return;
      const { tabs, addTab } = useTabsStore.getState();
      if (tabs.some((tab) => tab.path === path)) {
        setError(t('recovery.alreadyOpen'));
        return;
      }
      // 恢复只读入内存，直到正文成功写入磁盘才清理该草稿。
      addTab({ path, title: path.split(/[\\/]/).pop() || path, content, format, mtimeMs: 0, recoveryId: fileId });
      hide(fileId);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRestoring(null);
    }
  };

  const handleDiscard = async (fileId: string) => {
    try {
      await tauri.deleteDraft(fileId);
      hide(fileId);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="recovery-dialog" role="dialog" aria-label={t('recovery.title')}>
      <h2>{t('recovery.title')}</h2>
      {error && <div className="recovery-error">{error}</div>}
      <ul>
        {drafts.length === 0 && <li className="recovery-empty">{t('recovery.empty')}</li>}
        {drafts.map((d) => {
          const basename = d.path ? d.path.split(/[\\/]/).pop() || d.path : d.fileId;
          return (
            <li key={d.fileId}>
              <span title={d.path || d.fileId} className="recovery-label">
                {basename}
              </span>
              <button
                data-testid={`recovery-restore-${d.fileId}`}
                disabled={restoring === d.fileId}
                onClick={() => handleRestore(d.fileId)}
              >
                {restoring === d.fileId ? t('recovery.restoring') : t('recovery.restore')}
              </button>
              <button
                data-testid={`recovery-discard-${d.fileId}`}
                disabled={restoring === d.fileId}
                onClick={() => handleDiscard(d.fileId)}
              >
                {t('recovery.discard')}
              </button>
            </li>
          );
        })}
      </ul>
      <button onClick={onClose}>{t('recovery.close')}</button>
    </div>
  );
}
