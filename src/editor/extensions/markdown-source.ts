import { Mark } from '@tiptap/core';

/** 没有对应富文本节点的 Markdown 片段按纯文本显示，写回时保留原语法。 */
export const MarkdownSource = Mark.create({
  name: 'markdownSource',
  inclusive: false,
  renderHTML() {
    return ['span', { 'data-markdown-source': '' }, 0];
  },
  addGlobalAttributes() {
    return [
      { types: ['link'], attributes: { title: { default: null } } },
      { types: ['codeBlock'], attributes: { meta: { default: null, rendered: false } } },
      { types: ['tableHeader'], attributes: { align: { default: null } } },
      { types: ['listItem'], attributes: { checked: { default: null, rendered: false } } },
    ];
  },
});
