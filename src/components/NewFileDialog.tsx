import { save } from '@tauri-apps/plugin-dialog';
import { useT } from '../i18n/use-translation';
import { errorMessage } from '../tauri/client';
import { markdownExtensions } from '../tauri/use-external-files';
import { PromptModal } from './PromptModal';

interface Props {
  open: boolean;
  directory: string;
  onClose: () => void;
  onCreate: (path: string) => void;
}

export function NewFileDialog({ open, directory, onClose, onCreate }: Props) {
  const t = useT();
  const create = async (name: string) => {
    onClose();
    const filename = name.includes('.') && markdownExtensions.includes(name.split('.').pop()!.toLowerCase())
      ? name : `${name}.md`;
    try {
      const separator = directory.includes('\\') ? '\\' : '/';
      const path = directory
        ? directory.replace(/[\\/]+$/, '') + separator + filename
        : await save({ defaultPath: filename, title: t('dialog.newFile'),
            filters: [{ name: 'Markdown', extensions: markdownExtensions }] });
      if (path) onCreate(path);
    } catch (error) {
      window.alert(t('message.cannotCreateFile', { error: errorMessage(error) }));
    }
  };
  return <PromptModal
    open={open} title={t('dialog.newFile')} defaultValue="untitled.md"
    okLabel={t('dialog.create')} cancelLabel={t('dialog.cancel')} emptyError={t('validation.empty')}
    validate={(v) => /[\\/:*?"<>|]/.test(v) ? t('dialog.filenameInvalid') : null}
    onConfirm={create} onCancel={onClose}
  />;
}
