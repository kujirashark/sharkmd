import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { PrivacyDialog } from './PrivacyDialog';
import { telemetry } from '../telemetry/runtime';

describe('<PrivacyDialog>', () => {
  beforeEach(() => {
    localStorage.removeItem('sharkmd.telemetry.consent');
    localStorage.removeItem('sharkmd.telemetry.queue');
    localStorage.removeItem('sharkmd.telemetry.installId');
  });

  it('首次启动不能通过 Escape 关闭，选择后会持久化关闭状态', () => {
    const onClose = vi.fn();
    const { container } = render(<PrivacyDialog open required onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(container.querySelector<HTMLButtonElement>('.privacy-secondary')!);
    expect(telemetry.consent).toBe('opted_out');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('允许匿名统计后可以重置匿名 ID', () => {
    const onClose = vi.fn();
    const { container, rerender } = render(<PrivacyDialog open required onClose={onClose} />);

    fireEvent.click(container.querySelector<HTMLButtonElement>('.privacy-primary')!);
    const firstId = telemetry.anonymousInstallId;
    rerender(<PrivacyDialog open onClose={onClose} />);
    fireEvent.click(container.querySelector<HTMLButtonElement>('.privacy-reset')!);

    expect(telemetry.consent).toBe('opted_in');
    expect(telemetry.anonymousInstallId).not.toBe(firstId);
  });
});
