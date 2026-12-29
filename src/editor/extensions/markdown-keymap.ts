import { Extension } from '@tiptap/core';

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
      'Mod-Shift->': () => this.editor.commands.toggleBlockquote(),
    };
  },
});
