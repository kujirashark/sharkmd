import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import JSZip from 'jszip';

test('从菜单导出技术方案：本地图片嵌入 Word，网页链接保留目标', async ({ page }, testInfo) => {
  const samples = new URL('../../docs/samples/', import.meta.url);
  const markdown = await readFile(new URL('technical-proposal.md', samples), 'utf8');
  const svg = await readFile(new URL('assets/architecture.svg', samples), 'utf8');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', async (dialog) => {
    if (!dialog.message().includes('result.docx')) errors.push(dialog.message());
    await dialog.dismiss();
  });
  await page.addInitScript(
    ({ markdown, svg }) => {
      const path = '/demo/技术方案.md';
      const startup = [path];
      let next = 0;
      Object.assign(window, {
        isTauri: true,
        __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener() {} },
        __TAURI_INTERNALS__: {
          metadata: { currentWindow: { label: 'main' } },
          transformCallback: () => ++next,
          async invoke(
            command: string,
            args: { documentPath: string; src: string; handler: number; content: number[] },
          ) {
            switch (command) {
              case 'get_settings':
                return { language: 'zh-CN', theme: 'dark', lastRootPath: '/demo' };
              case 'list_drafts':
              case 'read_dir':
                return [];
              case 'take_open_files':
                return startup.splice(0);
              case 'open_file':
                return { text: markdown, mtimeMs: 1 };
              case 'read_document_image':
                if (args.documentPath !== path || args.src !== 'assets/architecture.svg')
                  throw new Error('图片路径不符');
                return new TextEncoder().encode(svg).buffer;
              case 'plugin:event|listen':
                return args.handler;
              case 'plugin:dialog|save':
                return '/demo/result.docx';
              case 'save_binary_file':
                Object.assign(window, { exported: args.content });
                return { mtimeMs: 2 };
              case 'set_settings':
              case 'watch':
              case 'plugin:event|unlisten':
                return;
              default:
                throw new Error(command);
            }
          },
        },
      });
    },
    { markdown: `${markdown}\n\n[项目说明](https://example.org/doc?a=1&b=2)`, svg },
  );
  await page.goto('/');
  await expect(page.locator('.ProseMirror')).toContainText('项目说明');
  await page.locator('.menu-trigger').first().click();
  await page.locator('.menu-dropdown-item').filter({ hasText: 'Word' }).click();
  const file = await page.waitForFunction(
    () => (window as Window & { exported?: number[] }).exported,
  );
  const data = Buffer.from((await file.jsonValue())!);
  await testInfo.attach('技术方案.docx', {
    body: data,
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const zip = await JSZip.loadAsync(data, { checkCRC32: true });
  const doc = await zip.file('word/document.xml')!.async('string');
  const rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
  expect(doc).toContain('<w:hyperlink');
  expect(rels).toContain('Target="https://example.org/doc?a=1&amp;b=2"');
  expect(doc).toContain('descr="架构示意图"');
  expect(doc).not.toContain('[图片:');
  const images = zip.file(/^word\/media\/.+\.png$/);
  expect(images).toHaveLength(1);
  const png = await images[0].async('nodebuffer');
  expect(png.readUInt32BE(16)).toBe(1280);
  expect(png.readUInt32BE(20)).toBe(440);
  expect(errors).toEqual([]);
});
