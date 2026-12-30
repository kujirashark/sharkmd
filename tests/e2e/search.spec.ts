import { test, expect } from '@playwright/test';

test('跨文件搜索：首次打开和复用标签时光标均落在所选命中前', async ({ page }) => {
  await page.addInitScript(() => {
    const file = '/notes/search.md';
    const heading = '## 🦈目标';
    const body = '目标，🦈**目标**';
    const text = [heading, '', '', body].join('\r\n');
    const match = { file, relPath: 'search.md', matchText: '目标' };
    Object.assign(window, {
      __TAURI_INTERNALS__: {
        invoke: async (cmd: string, args: { req?: { pattern: string }; path?: string }) => {
          switch (cmd) {
            case 'get_settings':
              return { theme: 'light', language: 'zh-CN', lastRootPath: '/notes' };
            case 'list_drafts':
            case 'read_dir':
              return [];
            case 'search_in_files':
              if (args.req?.pattern !== match.matchText) return [];
              // 与 Rust SearchMatch 一致，行列从 1 开始，表情符号算一个码点。
              return [
                { ...match, line: 1, col: 5, lineText: heading },
                { ...match, line: 4, col: 1, lineText: body },
                { ...match, line: 4, col: 7, lineText: body },
              ];
            case 'open_file':
              if (args.path !== file) throw new Error('打开了错误的搜索结果');
              return { text, mtimeMs: 1 };
            case 'watch':
              return;
            default:
              throw new Error(cmd);
          }
        },
      },
    });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.sidebar')).toBeVisible();
  await page.keyboard.press('Control+Shift+f');
  await page.getByTestId('search-input').fill('目标');
  const results = page.getByTestId('search-result');
  await expect(results).toHaveCount(3);
  const editor = page.locator('.ProseMirror');
  const caret = () =>
    editor.evaluate((root) => {
      const selection = document.getSelection();
      if (!selection?.isCollapsed || !selection.focusNode || !root.contains(selection.focusNode))
        return null;
      const block = [...root.querySelectorAll('h2,p')].find((el) =>
        el.contains(selection.focusNode),
      );
      if (!block) return null;
      // 在加粗边界处，浏览器可以把光标放在任一相邻文本节点上。
      const before = selection.getRangeAt(0).cloneRange();
      before.setStart(block, 0);
      return [block.tagName, before.toString()];
    });

  await results.nth(2).click();
  await expect(editor).toBeFocused();
  await expect.poll(caret).toEqual(['P', '目标，🦈']);
  await results.first().click();
  await expect.poll(caret).toEqual(['H2', '🦈']);
  await results.nth(1).click();
  await expect.poll(caret).toEqual(['P', '']);
  await expect(page.getByRole('tab')).toHaveCount(1);
  await expect(page.getByRole('tab')).not.toHaveClass(/dirty/);
});
