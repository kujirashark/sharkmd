import type { Editor } from '@tiptap/core';
import { NewFileDialog } from '../components/NewFileDialog';
import { PromptModal } from '../components/PromptModal';
import { useT } from '../i18n/use-translation';

export type DocumentAction = 'new' | 'link' | 'image';

interface Props {
  action: DocumentAction;
  directory: string;
  editor: Editor | null;
  onClose: () => void;
  onCreate: (path: string) => void;
}

/** 菜单、工具栏和快捷键共用同一组对话框，避免 WebView 拦截原生输入框。 */
export function DocumentDialogs({ action, directory, editor, onClose, onCreate }: Props) {
  const t = useT();
  if (action === 'new') {
    return <NewFileDialog open directory={directory} onClose={onClose} onCreate={onCreate} />;
  }
  if (!editor || editor.isDestroyed) return null;
  const link = action === 'link';
  return (
    <PromptModal
      open
      title={t(link ? 'dialog.linkUrl' : 'dialog.imageUrl')}
      message={t(link ? 'dialog.linkUrlHint' : 'dialog.imageUrlHint')}
      defaultValue={(link && editor.getAttributes('link').href) || 'https://'}
      placeholder={link ? 'https://example.com' : 'https://example.com/image.png'}
      okLabel={t('dialog.insert')}
      cancelLabel={t('dialog.cancel')}
      emptyError={t('validation.empty')}
      onConfirm={(url) => {
        onClose();
        const chain = editor.chain().focus();
        if (!link) chain.setImage({ src: url, alt: '' }).run();
        else if (editor.state.selection.empty && !editor.isActive('link')) {
          chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run();
        } else chain.extendMarkRange('link').setLink({ href: url }).run();
      }}
      onCancel={() => { onClose(); editor.commands.focus(); }}
    />
  );
}
