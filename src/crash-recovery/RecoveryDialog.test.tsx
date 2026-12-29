import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, fireEvent, waitFor, act } from '@testing-library/react';
import { RecoveryDialog } from './RecoveryDialog';
import i18n from '../i18n';
import { useTabsStore } from '../tabs/store';

// Ensure i18n is initialized to a known language before the component mounts.
beforeAll(async () => {
  await i18n.changeLanguage('zh-CN');
});

const { listDrafts: listDraftsFn, readDraft: readDraftFn, deleteDraft: deleteDraftFn } = vi.hoisted(() => ({
  listDrafts: vi.fn(),
  readDraft: vi.fn(),
  deleteDraft: vi.fn(),
}));

vi.mock('../tauri/client', () => ({
  tauri: {
    listDrafts: listDraftsFn,
    readDraft: readDraftFn,
    deleteDraft: deleteDraftFn,
  },
}));

describe('<RecoveryDialog>', () => {
  beforeEach(() => {
    listDraftsFn.mockReset();
    readDraftFn.mockReset();
    deleteDraftFn.mockReset();
  });

  it('lists drafts and removes the entry when discard is clicked', async () => {
    listDraftsFn
      .mockResolvedValueOnce([{ fileId: 'a', path: '/a.md', savedAtMs: 1 }])
      .mockResolvedValueOnce([]); // after delete
    deleteDraftFn.mockResolvedValue(undefined);

    const onClose = vi.fn();
    const { getByTestId, queryByTestId } = render(<RecoveryDialog onClose={onClose} />);
    const discardBtn = await waitFor(() => getByTestId('recovery-discard-a'));
    fireEvent.click(discardBtn);
    await waitFor(() => expect(queryByTestId('recovery-discard-a')).toBeNull());
    expect(deleteDraftFn).toHaveBeenCalledWith('a');
  });

  it('renders the localized title', async () => {
    listDraftsFn.mockResolvedValue([]);
    const onClose = vi.fn();
    const { getByText } = render(<RecoveryDialog onClose={onClose} />);
    await act(async () => {});
    expect(getByText(i18n.t('recovery.title'))).toBeTruthy();
  });

  // Regression: v0.2 had no Restore button (the read_draft API was
  // missing on both Rust and frontend sides). v0.3 wires it through.
  it('恢复后标为未保存，成功写盘前保留草稿', async () => {
    listDraftsFn
      .mockResolvedValueOnce([{ fileId: 'a', path: '/a.md', savedAtMs: 1 }])
      .mockResolvedValueOnce([]); // after restore + delete
    readDraftFn.mockResolvedValue({
      fileId: 'a',
      path: '/a.md',
      savedAtMs: 1,
      json: JSON.stringify({ type: 'doc', content: [{ type: 'paragraph' }] }),
    });
    deleteDraftFn.mockResolvedValue(undefined);

    useTabsStore.setState({ tabs: [], activeId: null });

    const onClose = vi.fn();
    const { getByTestId, queryByTestId } = render(<RecoveryDialog onClose={onClose} />);
    const restoreBtn = await waitFor(() => getByTestId('recovery-restore-a'));
    fireEvent.click(restoreBtn);

    await waitFor(() => expect(queryByTestId('recovery-restore-a')).toBeNull());
    expect(readDraftFn).toHaveBeenCalledWith('a');
    expect(deleteDraftFn).not.toHaveBeenCalled();

    const tabs = useTabsStore.getState().tabs;
    expect(tabs.find((t) => t.path === '/a.md')).toMatchObject({ dirty: true, recoveryId: 'a' });
  });

  it('同路径标签已打开时不丢弃草稿', async () => {
    useTabsStore.setState({ tabs: [], activeId: null });
    useTabsStore.getState().addTab({ path: '/a.md', title: 'a', content: { type: 'doc' }, mtimeMs: 1 });
    listDraftsFn.mockResolvedValue([{ fileId: 'a', path: '/a.md', savedAtMs: 1 }]);
    readDraftFn.mockResolvedValue({ path: '/a.md', json: '{"type":"doc","content":[]}' });
    const view = render(<RecoveryDialog onClose={vi.fn()} />);
    fireEvent.click(await view.findByTestId('recovery-restore-a'));
    expect(await view.findByText(i18n.t('recovery.alreadyOpen'))).toBeTruthy();
    expect(deleteDraftFn).not.toHaveBeenCalled();
  });
});
