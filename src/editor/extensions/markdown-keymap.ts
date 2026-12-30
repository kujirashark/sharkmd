import { Extension, type Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

// 快速按方向键选词后，浏览器可能还没发出 selectionchange。
// 快捷键读取原生选区时保留选取方向，不干预表格和多光标选区。
export function syncTextSelection({ view, state }: Editor) {
  if (
    !view.hasFocus() ||
    !(state.selection instanceof TextSelection) ||
    state.selection.ranges.length !== 1
  )
    return;
  const selection = view.dom.ownerDocument.getSelection();
  if (
    !selection?.anchorNode ||
    !selection.focusNode ||
    !view.dom.contains(selection.anchorNode) ||
    !view.dom.contains(selection.focusNode)
  )
    return;

  const anchor = view.posAtDOM(selection.anchorNode, selection.anchorOffset);
  const head = view.posAtDOM(selection.focusNode, selection.focusOffset);
  if (anchor === state.selection.anchor && head === state.selection.head) return;
  const next = TextSelection.between(state.doc.resolve(anchor), state.doc.resolve(head));
  view.dispatch(state.tr.setSelection(next));
}

/**
 * Keyboard extensions:
 *  - Mod-b/i: bold/italic
 *  - Mod-Shift->: blockquote
 *  - Alt-r / Alt-c: toggle regex / case-sensitive in find bar
 *
 * Note: Ctrl+D (multi-cursor accumulation) lives in the MultiCursor
 * extension. Alt+Click (extra cursor) lives in MultiCursor too. Esc
 * (collapse cursors) lives in MultiCursor too.
 */
export const MarkdownKeymap = Extension.create({
  name: 'markdownKeymap',
  addKeyboardShortcuts() {
    return {
      'Mod-b': () => this.editor.commands.toggleBold(),
      'Mod-i': () => this.editor.commands.toggleItalic(),
      'Mod-k': () => {
        syncTextSelection(this.editor);
        return false; // 继续交给菜单栏打开共用的链接对话框。
      },
      'Mod-Shift->': () => this.editor.commands.toggleBlockquote(),
    };
  },
});
