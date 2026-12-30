import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from '../components/Modal';
import { telemetry } from '../telemetry/runtime';
import type { ConsentState } from '../telemetry';
import './PrivacyDialog.css';

export interface PrivacyDialogProps {
  open: boolean;
  /** 首次启动必须明确选择，不能通过遮罩或 Escape 绕过。 */
  required?: boolean;
  onClose: () => void;
}

export function PrivacyDialog({ open, required = false, onClose }: PrivacyDialogProps) {
  const { t } = useTranslation();
  const [consent, setConsent] = useState<ConsentState>(telemetry.consent);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConsent(telemetry.consent);
    setResetDone(false);
  }, [open]);

  const choose = (next: 'opted_in' | 'opted_out') => {
    telemetry.setConsent(next);
    if (next === 'opted_in') telemetry.track('app_installed');
    setConsent(next);
    onClose();
  };

  const resetId = () => {
    telemetry.resetInstallId();
    setResetDone(true);
  };

  const close = required ? () => undefined : onClose;

  return (
    <Modal open={open} title={t('privacy.title')} onClose={close}>
      <div className="privacy-dialog">
        <p>{t('privacy.intro')}</p>
        <ul>
          <li>{t('privacy.itemAnonymous')}</li>
          <li>{t('privacy.itemNoDocument')}</li>
          <li>{t('privacy.itemControl')}</li>
        </ul>
        {consent !== 'unknown' && (
          <p className="privacy-status">
            {consent === 'opted_in' ? t('privacy.enabled') : t('privacy.disabled')}
          </p>
        )}
        {consent !== 'unknown' && (
          <div className="privacy-reset-row">
            <button className="text-button privacy-reset" onClick={resetId}>
              {t('privacy.resetId')}
            </button>
            {resetDone && <span className="privacy-reset-done">{t('privacy.resetDone')}</span>}
          </div>
        )}
        <div className="privacy-actions">
          <button className="text-button privacy-secondary" onClick={() => choose('opted_out')}>
            {t('privacy.optOut')}
          </button>
          <button className="text-button privacy-primary" onClick={() => choose('opted_in')}>
            {t('privacy.optIn')}
          </button>
        </div>
        {!required && (
          <button className="privacy-close" onClick={onClose}>{t('privacy.close')}</button>
        )}
      </div>
    </Modal>
  );
}
