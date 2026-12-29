import { Extension, InputRule, textblockTypeInputRule, wrappingInputRule } from '@tiptap/core';
import type { Schema } from 'prosemirror-model';

/**
 * Markdown auto-format rules — `# ` → H1, `**text**` → bold, etc.
 *
 * Implementation note: this file uses TipTap's `InputRule` (from
 * `@tiptap/core`), NOT prosemirror-inputrules' `InputRule`. The two have
 * different field names — TipTap's expects `{ find, handler }` while
 * prosemirror's is `{ match, handler }` — and TipTap's inputRulesPlugin
 * reads `rule.find` at runtime. Mixing them caused a silent
 * `find is not a function` TypeError on every keydown, which is why
 * typing Enter / `#` / `**` did nothing in the editor until the
 * real-keydown regression test surfaced it.
 *
 * The handler signature is TipTap's: `({ state, range, match, chain })`
 * and mutates `state.tr` directly. Returning `null` aborts the rule,
 * returning anything else lets the plugin dispatch the transaction.
 */

type RuleSet = (schema: Schema) => InputRule[];

// 使用 TipTap 的规则在删除前缀后重新计算块位置，避免在文末复用越界的旧范围。
export const blockRules: RuleSet = (schema) => [
  textblockTypeInputRule({
    find: /^(#{1,6}) $/, type: schema.nodes.heading,
    getAttributes: (match) => ({ level: match[1].length }),
  }),
  wrappingInputRule({ find: /^[-*+] $/, type: schema.nodes.bulletList }),
  wrappingInputRule({ find: /^1\. $/, type: schema.nodes.orderedList }),
  wrappingInputRule({ find: /^> $/, type: schema.nodes.blockquote }),
  textblockTypeInputRule({ find: /^```$/, type: schema.nodes.codeBlock }),
  new InputRule({
    find: /^---$/,
    handler: ({ range, chain }) => {
      chain().deleteRange(range).setHorizontalRule().run();
    },
  }),
];

export const inlineRules: RuleSet = (schema) => [
  new InputRule({
    find: /\*\*([^*]+)\*\*$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const node = schema.text(text, [schema.marks.bold!.create()]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
  new InputRule({
    find: /(?<!\*)\*([^*]+)\*(?!\*)$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const node = schema.text(text, [schema.marks.italic!.create()]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
  new InputRule({
    find: /_([^_]+)_$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const node = schema.text(text, [schema.marks.italic!.create()]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
  new InputRule({
    find: /~~([^~]+)~~$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const node = schema.text(text, [schema.marks.strike!.create()]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
  new InputRule({
    find: /`([^`]+)`$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const node = schema.text(text, [schema.marks.code!.create()]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
  new InputRule({
    find: /\[([^\]]+)\]\(([^)]+)\)$/,
    handler: ({ state, range, match }) => {
      const tr = state.tr;
      const text = match[1] ?? '';
      const href = match[2] ?? '';
      const node = schema.text(text, [schema.marks.link!.create({ href, title: null })]);
      tr.replaceWith(range.from, range.to, node);
    },
  }),
];

export const MarkdownInputRules = Extension.create({
  name: 'markdownInputRules',
  addInputRules() {
    return [
      ...blockRules(this.editor.schema),
      ...inlineRules(this.editor.schema),
    ];
  },
});
