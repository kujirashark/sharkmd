import { afterEach, describe, expect, it, vi } from 'vitest';
import { type JSONContent } from '@tiptap/core';
import JSZip from 'jszip';
import { tauri } from '../tauri/client';
import { parseMarkdown } from '../editor/bridge';
import { exportToDocx } from './export-docx';

const basePath = '/demo/说明.md';
const png = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  ),
  (c) => c.charCodeAt(0),
);

async function unpack(doc: JSONContent) {
  const blob = await exportToDocx(doc, { title: '说明', basePath });
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const xml = await zip.file('word/document.xml')!.async('string');
  const rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
  const word = new DOMParser().parseFromString(xml, 'text/xml');
  expect(word.querySelector('parsererror')).toBeNull();
  return { zip, xml, word, rels };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Word 本地图片', () => {
  it('正文、列表、表格和独立图片共用文件，按可用宽度等比缩放', async () => {
    const read = vi.spyOn(tauri, 'readDocumentImage').mockResolvedValue(png.buffer);
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:demo', revokeObjectURL: revoke });
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 1600;
        naturalHeight = 800;
        async decode() {}
      },
    );
    const src = 'assets/图%201.png';
    const image = `![方案图](${src})`;
    const doc = parseMarkdown(
      `上文${image}下文\n\n- ${image}\n\n| A | B |\n| - | - |\n| ${image} | 测试 |`,
    );
    doc.content!.push({ type: 'image', attrs: { src, alt: '独立图片' } });
    const { word, zip, xml, rels } = await unpack(doc);
    expect(read.mock.calls).toEqual([[basePath, src]]);
    expect(revoke).toHaveBeenCalledWith('blob:demo');
    expect(xml).not.toContain('[图片:');
    expect(xml).not.toContain(src);
    expect(rels).not.toContain('TargetMode="External"');
    const media = zip.file(/^word\/media\/.*\.png$/);
    expect(media).toHaveLength(1);
    expect(await media[0].async('uint8array')).toEqual(png);
    const drawings = [...word.getElementsByTagName('wp:docPr')];
    expect(new Set(drawings.map((d) => d.id)).size).toBe(4);
    expect(drawings[3].getAttribute('descr')).toBe('独立图片');
    const sizes = [...word.getElementsByTagName('wp:extent')];
    for (const size of sizes) {
      expect(Number(size.getAttribute('cx'))).toBeLessThanOrEqual(600 * 9525);
      expect(Number(size.getAttribute('cx'))).toBe(2 * Number(size.getAttribute('cy')));
    }
    expect(Number(sizes[2].getAttribute('cx'))).toBeLessThan(300 * 9525);
  });

  it('无法加载时保留说明，不请求网络或把本地路径写进成稿', async () => {
    const read = vi.spyOn(tauri, 'readDocumentImage').mockRejectedValue(new Error('找不到文件'));
    const doc = parseMarkdown('![缺图](assets/missing.jpg) ![网络](https://example.org/a.png)');
    doc.content!.push({ type: 'image', attrs: { src: '/private/example.png' } });
    const { xml, rels } = await unpack(doc);
    expect(read.mock.calls).toEqual([[basePath, 'assets/missing.jpg']]);
    expect(xml).toContain('[图片: 缺图]');
    expect(xml).toContain('[图片: 网络]');
    expect(xml).toContain('[图片: 无描述]');
    expect(xml + rels).not.toMatch(/private|example\.org|missing\.jpg/);
  });
});
