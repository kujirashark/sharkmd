import type { Editor as TiptapEditor } from '@tiptap/core';
import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useThemeStore } from '../../theme/store';
import { parseMarkdown, serializeMarkdown } from '../bridge';
import { Editor } from '../Editor';

// jsdom 没有 SVG 布局引擎，只替换图表生成与语法着色，保留真实的节点和编辑事务。
vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: async (_id: string, source: string) => {
      if (!source.startsWith('graph')) throw new Error('图表语法错误');
      return { svg: '<svg><title>流程图</title></svg>' };
    },
  },
}));

vi.mock('shiki', () => ({
  createHighlighter: async () => ({
    codeToHtml(text: string, options: { lang: string; theme: string }) {
      if (options.lang !== 'ts') throw new Error('未加载语言');
      return `<pre class="${options.theme}">${text}</pre>`;
    },
  }),
}));

afterEach(() => {
  useThemeStore.setState({ theme: 'light' });
});

async function mount(markdown: string) {
  let editor!: TiptapEditor;
  const { container } = render(
    <Editor
      value={parseMarkdown(markdown)}
      onChange={vi.fn()}
      onEditorReady={(e) => (editor = e)}
    />,
  );
  await waitFor(() => expect(editor).toBeDefined());
  // jsdom 不负责可编辑区域的布局或滚动，仍让 TipTap 自己处理聚焦和选区。
  editor.view.dom.tabIndex = 0;
  editor.view.setProps({ handleScrollToSelection: () => true });
  return { container, editor };
}

describe('公式编辑', () => {
  it('行内公式在输入法确认和 Shift+Enter 时保持编辑，Enter 提交到 Markdown', async () => {
    const { container, editor } = await mount('能量 $E=mc^2$。');
    await waitFor(() => expect(container.querySelector('.math-inline .katex')).toBeInTheDocument());
    fireEvent.doubleClick(container.querySelector('.math-inline')!);
    const input = container.querySelector('textarea')!;
    expect(input).toHaveValue('E=mc^2');
    fireEvent.change(input, { target: { value: 'x^2' } });
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(input).toBeInTheDocument();
    expect(serializeMarkdown(editor.getJSON())).toContain('$E=mc^2$');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).not.toBeInTheDocument();
    expect(serializeMarkdown(editor.getJSON())).toContain('能量 $x^2$。');
    expect(editor.getHTML()).toContain('math-inline');
  });

  it('独立公式按 Escape 放弃草稿，再次编辑时失焦保存', async () => {
    const { container, editor } = await mount('$$\na+b\n$$');
    await waitFor(() =>
      expect(container.querySelector('.math-display .katex')).toBeInTheDocument(),
    );
    fireEvent.doubleClick(container.querySelector('.math-display')!);
    let input = container.querySelector('textarea')!;
    fireEvent.change(input, { target: { value: '放弃' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.doubleClick(container.querySelector('.math-display')!);
    input = container.querySelector('textarea')!;
    expect(input).toHaveValue('a+b');
    fireEvent.change(input, { target: { value: 'c+d' } });
    fireEvent.blur(input);
    expect(serializeMarkdown(editor.getJSON())).toContain('$$\nc+d\n$$');
    expect(editor.getHTML()).toContain('math-display');
  });
});

describe('代码与图表预览', () => {
  it('切换主题更新预览，单击后在原代码块中编辑', async () => {
    const { container, editor } = await mount('上文\n\n```ts\nconst n = 1\n```');
    await waitFor(() =>
      expect(container.querySelector('.github-light')).toHaveTextContent('const n = 1'),
    );
    act(() => useThemeStore.setState({ theme: 'dark' }));
    await waitFor(() => expect(container.querySelector('.github-dark')).toBeInTheDocument());
    fireEvent.click(container.querySelector('.github-dark')!);
    await waitFor(() => expect(container.querySelector('pre.code-block')).toBeVisible());
    expect(editor.state.selection.$from.parent.type.name).toBe('codeBlock');
    expect(editor.state.selection.$from.parentOffset).toBe(0);
  });

  it('未知语言和无语言代码块保留可编辑源码', async () => {
    const { container } = await mount('```unknown\nfirst\n```\n\n```\nsecond\n```');
    const code = container.querySelectorAll('pre.code-block');
    expect(code).toHaveLength(2);
    expect(code[0]).toBeVisible();
    expect(code[0]).toHaveTextContent('first');
    expect(code[1]).toHaveTextContent('second');
  });

  it('Mermaid 出错时显示原文，修正后恢复预览，双击定位源码', async () => {
    const { container, editor } = await mount('```mermaid\n错误源码\n```');
    await waitFor(() =>
      expect(container.querySelector('.mermaid-error')).toHaveTextContent('错误源码'),
    );
    act(() => {
      editor.commands.setContent(parseMarkdown('```mermaid\ngraph TD\nA --> B\n```'));
    });
    await waitFor(() => expect(container.querySelector('.mermaid-svg svg')).toBeInTheDocument());
    expect(container.querySelector('.mermaid-error')).toBeNull();
    fireEvent.doubleClick(container.querySelector('.mermaid-block')!);
    await waitFor(() => expect(container.querySelector('pre.code-block')).toBeVisible());
    expect(editor.state.selection.$from.parent.textContent).toBe('graph TD\nA --> B');
  });
});
