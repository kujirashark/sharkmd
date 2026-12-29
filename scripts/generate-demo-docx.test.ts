/** 手动验证 Word / WPS 时设置 SHARKMD_DEMO_DOCX 为输出路径。常规测试只在内存中生成。 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { exportToDocx } from '../src/export/export-docx';
import { parseMarkdown } from '../src/editor/bridge';

describe('generate demo .docx for manual verification', () => {
  it('从示例 Markdown 生成 Word 文档', async () => {
    const mdPath = path.resolve(__dirname, '../docs/v0.2-demo.md');
    if (!fs.existsSync(mdPath)) {
      throw new Error(`Missing demo markdown at ${mdPath}`);
    }
    const md = fs.readFileSync(mdPath, 'utf-8');
    const json = parseMarkdown(md);
    const blob = await exportToDocx(json, { title: 'sharkmd v0.2 demo' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(2000);
    const outPath = process.env.SHARKMD_DEMO_DOCX;
    if (outPath) fs.writeFileSync(outPath, bytes, { flag: 'wx' });
  });
});
