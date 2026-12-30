import { test, expect, type Page } from '@playwright/test';

// 浏览器运行真实 React/TipTap，桌面文件接口使用每个页面独立的内存文件，避免触碰用户目录。
async function openEditor(page: Page, startup: boolean | 'home' = false) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((startup) => {
    const incoming = startup === true ? ['/外部 资料/导入 文件.MD'] : [];
    const handlers = new Map<number, () => void>();
    const events = new Map<number, string>();
    let next = 0;
    const files: Record<string, string> = {
      '/notes/a.md': '# 标题\n\nHello **bold** world.\n',
      '/notes/b.md': '第二篇',
      '/外部 资料/导入 文件.MD':
        '# 外部文档\n\n| A | B |\n| - | - |\n| 1 | |\n\n```\nhello\n```\n\n行内 $x$ 和 **一 *二* 三**。',
    };
    Object.assign(window, {
      isTauri: true,
      __TAURI_EVENT_PLUGIN_INTERNALS__: {
        unregisterListener: (_event: string, id: number) => events.delete(id),
      },
      openExternal: (paths: string[]) => {
        incoming.push(...paths);
        for (const [id, name] of events) if (name === 'files:open') handlers.get(id)?.();
      },
      __TAURI_INTERNALS__: {
        metadata: { currentWindow: { label: 'main' } },
        transformCallback: (cb: () => void) => {
          handlers.set(++next, cb);
          return next;
        },
        invoke: async (
          cmd: string,
          args: {
            path: string;
            content: string;
            handler: number;
            event: string;
            options?: { directory?: boolean };
          },
        ) => {
          switch (cmd) {
            case 'plugin:event|listen':
              events.set(args.handler, args.event);
              return args.handler;
            case 'plugin:event|unlisten':
              return;
            case 'take_open_files':
              return incoming.splice(0);
            case 'plugin:dialog|open':
              return args.options?.directory ? '/notes' : ['/外部 资料/导入 文件.MD'];
            case 'list_drafts':
              return [];
            case 'get_settings':
              return {
                theme: 'light',
                language: 'zh-CN',
                lastRootPath: startup === 'home' ? null : '/notes',
              };
            case 'set_settings':
              return;
            case 'read_dir':
              return Object.keys(files)
                .filter((p) => p.startsWith('/notes/'))
                .map((path) => ({ path, name: path.split('/').pop(), isDir: false, isMd: true }));
            case 'open_file':
              return {
                text: files[args.path],
                mtimeMs: 1,
                format: { encoding: 'UTF-8', crlf: false },
              };
            case 'create_file':
              if (args.path in files) throw { code: 'file_exists' };
              files[args.path] = '';
              return;
            case 'save_document':
            case 'save_file':
              files[args.path] = args.content;
              return { mtimeMs: 2 };
            case 'watch':
            case 'save_draft':
            case 'delete_draft':
              return;
            default:
              throw new Error(cmd);
          }
        },
      },
    });
  }, startup);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  if (startup) return errors;
  await page.locator('.file-tree .file').filter({ hasText: 'a.md' }).click();
  await expect(page.locator('.ProseMirror h1')).toHaveText('标题');
  return errors;
}

test.describe('首启时打开外部文档', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('本地存储可读但写满时，选择「仅本地使用」后仍能编辑', async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (this === localStorage) throw new DOMException('存储空间已满', 'QuotaExceededError');
        setItem.call(this, key, value);
      };
    });
    const errors = await openEditor(page, true);
    const dialog = page.getByRole('dialog', { name: '隐私设置' });
    await dialog.getByRole('button', { name: '仅本地使用' }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('sharkmd.telemetry.consent'))).toBeNull();

    const heading = page.locator('.ProseMirror h1');
    await heading.click();
    await page.keyboard.press('End');
    await page.keyboard.insertText('已编辑');
    await expect(heading).toHaveText('外部文档已编辑');
    expect(errors).toEqual([]);
  });
});

test('首页操作、切换主题和工作目录，窄窗口下工具栏可用', async ({ page }) => {
  const errors = await openEditor(page, 'home');
  await expect(page.locator('.welcome')).toBeVisible();
  await expect(page.locator('.sidebar')).toHaveCount(0);
  await page.getByRole('button', { name: '新建文件' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTitle('深色', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: '打开文件夹' }).click();
  await expect(page.locator('.file-tree .file')).toHaveCount(2);
  await page.getByRole('button', { name: '打开文件', exact: true }).click();
  await expect(page.locator('.ProseMirror h1')).toHaveText('外部文档');
  await page.setViewportSize({ width: 1024, height: 680 });
  await expect(page.locator('.toolbar')).toBeVisible();
  expect(await page.locator('.toolbar').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await page.locator('.file-tree .file').first().click();
  await expect(page.locator('.file-tree [aria-current="page"]')).toHaveText('a.md');
  await page.getByTitle('浅色', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});

test('快捷键和工具栏共用链接输入框，编辑后保留原文字', async ({ page }) => {
  const errors = await openEditor(page);
  await page.locator('.ProseMirror p').click();
  await page.keyboard.press('Home');
  await page.keyboard.press('Control+Shift+ArrowRight');
  await page.keyboard.press('Control+k');
  await page.getByTestId('prompt-input').fill('https://example.com/one');
  await page.keyboard.press('Enter');
  const link = page.locator('.ProseMirror a');
  await expect(link).toHaveText('Hello');
  await link.click();
  await page.getByRole('button', { name: /^插入链接/ }).click();
  await expect(page.getByTestId('prompt-input')).toHaveValue('https://example.com/one');
  await page.getByTestId('prompt-input').fill('https://example.com/two');
  await page.getByTestId('prompt-ok').click();
  await expect(link).toHaveAttribute('href', 'https://example.com/two');
  await expect(page.locator('.ProseMirror p')).toHaveText('Hello bold world.');
  expect(errors).toEqual([]);
});

test('Ctrl+D 追加匹配后能连续改名，Esc 恢复单个光标', async ({ page }) => {
  const errors = await openEditor(page);
  const paragraphs = page.locator('.ProseMirror p');
  await paragraphs.first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('old old old');
  await page.keyboard.press('Home');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+d');
  await page.keyboard.press('Control+d');
  await expect(paragraphs.last().locator('.column-selection')).toHaveCount(3);
  await page.keyboard.type('noteId');
  await expect(paragraphs.last()).toHaveText('noteId noteId noteId');
  await page.keyboard.press('Escape');
  await page.keyboard.type('!');
  await expect(paragraphs.last()).toHaveText('noteId! noteId noteId');
  await expect(paragraphs.first()).toHaveText('Hello bold world.');
  expect(errors).toEqual([]);
});

test('Alt 单击追加光标，Alt 拖选按列替换多行', async ({ page }) => {
  const errors = await openEditor(page);
  const paragraphs = page.locator('.ProseMirror p');
  await paragraphs.first().click();
  await page.keyboard.press('End');
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('12345');
  }
  const point = (row: number, column: number) =>
    paragraphs.nth(row).evaluate((el, offset) => {
      const range = document.createRange();
      range.setStart(el.firstChild!, offset);
      range.collapse(true);
      const rect = range.getBoundingClientRect();
      return { x: rect.left, y: rect.top + rect.height / 2 };
    }, column);
  const from = await point(1, 1);
  const to = await point(3, 4);
  await page.mouse.click(from.x, from.y);
  await page.keyboard.down('Alt');
  await page.mouse.click(to.x, to.y);
  await page.keyboard.up('Alt');
  await expect(page.locator('.multi-cursor-caret')).toHaveCount(1);
  // 一次插入整段文字，撤销这次编辑时两个插入点应同时恢复。
  await page.keyboard.insertText('ab');
  await expect(paragraphs).toHaveText(['Hello bold world.', '1ab2345', '12345', '1234ab5']);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  await expect(paragraphs).toHaveText(['Hello bold world.', '12345', '12345', '12345']);
  await page.mouse.move(from.x, from.y);
  await page.keyboard.down('Alt');
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up('Alt');
  await expect(page.locator('.column-selection')).toHaveText(['234', '234', '234']);
  await page.keyboard.type('ok');
  await expect(paragraphs).toHaveText(['Hello bold world.', '1ok5', '1ok5', '1ok5']);
  expect(errors).toEqual([]);
});

test('粘贴 Markdown 表格后保留上文，代码块粘贴保持原文', async ({ page }) => {
  const errors = await openEditor(page);
  const editor = page.locator('.ProseMirror');
  await editor.locator('p').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  const paste = (text: string) =>
    editor.evaluate((el, text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      el.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
      );
    }, text);
  await paste('| 甲 | 乙 |\n| - | - |\n| 1 | |\n\n```\nabc\n```');
  await expect(editor.locator('th')).toHaveCount(2);
  await expect(editor.locator('strong')).toHaveText('bold');
  await editor.locator('pre code').click();
  await page.keyboard.press('End');
  await paste('**123**');
  await expect(editor.locator('pre code')).toHaveText('abc**123**');
  expect(errors).toEqual([]);
});

test('外部启动、运行中再打开、文件对话框共用现有标签', async ({ page }) => {
  const errors = await openEditor(page, true);
  await expect(page.locator('.ProseMirror h1')).toHaveText('外部文档');
  await expect(page.locator('.ProseMirror th')).toHaveCount(2);
  await expect(page.locator('.ProseMirror pre code')).toHaveText('hello');
  await expect(page.locator('.ProseMirror .math-inline')).toBeVisible();
  await expect(page.locator('.ProseMirror strong')).toHaveText('一 二 三');
  await page.evaluate(() => {
    const app = window as unknown as { openExternal: (paths: string[]) => void };
    app.openExternal(['/notes/a.md', '/notes/b.md']);
  });
  await expect(page.getByRole('tab')).toHaveCount(3);
  await expect(page.locator('.ProseMirror')).toHaveText('第二篇');
  await page.keyboard.press('Control+o');
  await expect(page.locator('.ProseMirror h1')).toHaveText('外部文档');
  await expect(page.getByRole('tab')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('键入 Markdown、切换标签、关闭再打开时内容完整', async ({ page }) => {
  const errors = await openEditor(page);
  const editor = page.locator('.ProseMirror');
  await editor.locator('p').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('## Test');
  await expect(editor.locator('h2')).toHaveText('Test');
  await page.locator('.file-tree .file').filter({ hasText: 'b.md' }).click();
  await expect(editor).toHaveText('第二篇');
  await expect(page.getByRole('tab').filter({ hasText: 'a.md' })).not.toHaveClass(/dirty/);
  await page.getByRole('tab').filter({ hasText: 'a.md' }).locator('.close').click();
  await page.locator('.file-tree .file').filter({ hasText: 'a.md' }).click();
  await expect(editor.locator('h2')).toHaveText('Test');
  await expect(editor.locator('strong')).toHaveText('bold');
  expect(errors).toEqual([]);
});

test('快捷键新建、插入代码块、保存、关闭和重开', async ({ page }) => {
  const errors = await openEditor(page);
  await page.keyboard.press('Control+n');
  await page.getByTestId('prompt-input').fill('code');
  await page.getByTestId('prompt-ok').click();
  await expect(page.getByRole('tab', { selected: true })).toContainText('code.md');
  await page.getByRole('button', { name: /^代码块/ }).click();
  const code = page.locator('.ProseMirror pre code');
  await expect(code).toHaveCount(1);
  await code.click();
  await page.keyboard.type('const value = 42');
  await page.keyboard.press('Control+s');
  await page.keyboard.press('Control+w');
  await expect(page.getByRole('tab')).toHaveCount(1);
  await page.locator('.file-tree .file').filter({ hasText: 'code.md' }).click();
  await expect(code).toHaveText('const value = 42');
  expect(errors).toEqual([]);
});

test('查找替换后立即刷新结果，撤销后恢复原文', async ({ page }) => {
  const errors = await openEditor(page);
  await page.keyboard.press('Control+f');
  await page.locator('.findbar-input').fill('Hello bold');
  await expect(page.locator('.findbar-count')).toHaveText('1 / 1');
  await page.getByTitle('切换替换').click();
  await page.getByPlaceholder('替换为').fill('你好');
  await page.locator('.findbar-replace-btn').first().click();
  await expect(page.locator('.ProseMirror p')).toHaveText('你好 world.');
  await expect(page.locator('.findbar-count')).toHaveText('无结果');
  await page.locator('.ProseMirror p').click();
  await page.keyboard.press('Control+z');
  await expect(page.locator('.ProseMirror p')).toHaveText('Hello bold world.');
  await expect(page.locator('.findbar-count')).toHaveText('1 / 1');
  expect(errors).toEqual([]);
});
