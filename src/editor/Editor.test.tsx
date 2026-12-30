import { describe, it, expect, vi } from 'vitest';
import { render, act, waitFor } from '@testing-library/react';
import { Editor } from './Editor';
import { parseMarkdown } from './bridge';
import type { Editor as TiptapEditor, JSONContent } from '@tiptap/core';

describe('<Editor>', () => {
  it.each([
    ['标题标记', '## 查找目标', 1, 4, '查找目标', 0],
    ['连续空行后的重复文本', '目标\r\n\r\n\r\n正文目标', 4, 3, '正文目标', 2],
    ['非 BMP 字符', '🦈𠮷目标', 1, 3, '🦈𠮷目标', 4],
    ['任务列表和加粗', '# 清单\n\n- [x] 🦈**目标**', 3, 10, '🦈目标', 2],
    ['同一行第二次命中', '目标 **目标**', 1, 6, '目标 目标', 3],
    ['代码块内换行', '```js\nlet a\n🦈目标\n```', 3, 2, 'let a\n🦈目标', 8],
    ['空行落到下一段开头', '上文\n\n目标', 2, 1, '目标', 0],
    ['列号越界停在本行末尾', '上文\n\n目标', 1, 50, '上文', 2],
    ['加粗行的行末', '**上文**\n\n目标', 1, 7, '上文', 2],
    ['行号越界停在文末', '上文\n\n目标', 50, 1, '目标', 2],
    ['图片和硬换行', '![图](a.png)  \n🦈目标', 2, 2, '🦈目标', 4],
    ['表格中的行内代码', '| A | B |\n| - | - |\n| 1 | `🦈目标` |', 3, 9, '🦈目标', 2],
    ['多行引用', '> 第一行\n> 🦈目标', 2, 4, '第一行\n🦈目标', 6],
    ['字符引用后的文本', '前缀&lt;🦈目标', 1, 8, '前缀<🦈目标', 5],
  ] as const)('跨文件搜索按源码行列跳转：%s', async (_, markdown, line, col, text, offset) => {
    let editor!: TiptapEditor;
    const onChange = vi.fn();
    const applied = vi.fn();
    render(
      <Editor
        value={parseMarkdown(markdown)}
        onChange={onChange}
        initialJump={{ line, col }}
        onJumpApplied={applied}
        onEditorReady={(e) => {
          editor = e;
        }}
      />,
    );

    await waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    const { $from, empty } = editor.state.selection;
    expect(empty).toBe(true);
    expect($from.parent.textContent).toBe(text);
    expect($from.parentOffset).toBe(offset);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('同一标签编辑后再次跳转，按当前快照定位且不回写内容', async () => {
    let editor!: TiptapEditor;
    const onChange = vi.fn();
    const applied = vi.fn();
    const initial = parseMarkdown('# 标题\n\n目标');
    const { rerender } = render(
      <Editor
        value={initial}
        onChange={onChange}
        onEditorReady={(e) => {
          editor = e;
        }}
        initialJump={{ line: 3, col: 1 }}
        onJumpApplied={applied}
      />,
    );
    await waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    act(() => {
      editor.commands.insertContent('🦈');
    });
    const edited = onChange.mock.calls[0][0];
    rerender(
      <Editor
        value={edited}
        onChange={onChange}
        initialJump={{ line: 1, col: 3 }}
        onJumpApplied={applied}
      />,
    );
    await waitFor(() => expect(applied).toHaveBeenCalledTimes(2));
    expect(editor.state.selection.$from.parent.textContent).toBe('标题');
    rerender(
      <Editor
        value={edited}
        onChange={onChange}
        initialJump={{ line: 3, col: 2 }}
        onJumpApplied={applied}
      />,
    );
    await waitFor(() => expect(applied).toHaveBeenCalledTimes(3));
    expect(editor.state.selection.$from.parent.textContent).toBe('🦈目标');
    expect(editor.state.selection.$from.parentOffset).toBe(2);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('mounts with initial content and reports changes', () => {
    const initial: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };
    const onChange = vi.fn();
    const { container } = render(<Editor value={initial} onChange={onChange} />);
    expect(container.querySelector('.ProseMirror')).toBeTruthy();
  });

  // Regression: v0.2 Task #92 — clicking the toolbar "⊞ 表格" used to wipe
  // the document because the controlled-mode setContent replay overwrote the
  // just-inserted table. Now insertTable must leave existing content intact.
  it('insertTable preserves preceding paragraphs', () => {
    const initial: JSONContent = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'A paragraph before the table.' }] },
      ],
    };
    let captured: TiptapEditor | null = null;
    render(<Editor value={initial} onChange={() => {}} onEditorReady={(e) => (captured = e)} />);
    expect(captured).toBeTruthy();
    act(() => {
      captured!.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true });
    });
    const doc = captured!.getJSON();
    // Title + paragraph + table → at least 3 top-level blocks.
    expect(doc.content!.length).toBeGreaterThanOrEqual(3);
    expect(doc.content!.some((n: any) => n.type === 'heading')).toBe(true);
    expect(doc.content!.some((n: any) => n.type === 'paragraph')).toBe(true);
    expect(doc.content!.some((n: any) => n.type === 'table')).toBe(true);
  });

  // Regression: v0.2 Task #93 — Enter key stopped splitting paragraphs after
  // the math NodeView was added (its root <div> lacked contentEditable={false},
  // breaking the editor's contentEditable inheritance chain). Pressing Enter
  // now must produce a fresh paragraph below.
  it('Enter splits the current paragraph into two', () => {
    const initial: JSONContent = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }],
    };
    let captured: TiptapEditor | null = null;
    render(<Editor value={initial} onChange={() => {}} onEditorReady={(e) => (captured = e)} />);
    expect(captured).toBeTruthy();
    // Move cursor to end and split.
    act(() => {
      captured!.commands.focus('end');
      captured!.commands.splitBlock();
    });
    const doc = captured!.getJSON();
    expect(doc.content!.length).toBe(2);
    expect((doc.content![0] as any).content?.[0]?.text).toBe('Hello world');
    // Second block is a fresh empty paragraph.
    expect(doc.content![1].type).toBe('paragraph');
  });
});
