import type { JSONContent } from '@tiptap/core';
import { ImageRun } from 'docx';
import { tauri } from '../tauri/client';

interface Picture {
  data: Uint8Array;
  type: 'jpg' | 'png';
  width: number;
  height: number;
}

const MAX_MEDIA_BYTES = 32 * 1024 * 1024;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
};

// 通过浏览器的图片解码器加载，SVG 不插入页面，避免执行文档中的脚本。
async function decodePicture(blob: Blob): Promise<Picture> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height || width * height > 32_000_000) throw new Error('图片尺寸无效');
    if (blob.type === 'image/jpeg' || blob.type === 'image/png') {
      return {
        type: blob.type === 'image/jpeg' ? 'jpg' : 'png',
        data: new Uint8Array(await blob.arrayBuffer()),
        width,
        height,
      };
    }
    // 旧版 Word 和 WPS 对 SVG、WebP 支持不一，转换为 PNG 嵌入。
    const canvas = document.createElement('canvas');
    const scale = Math.min(blob.type === 'image/svg+xml' ? 2 : 1, 3000 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('无法创建画布');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('无法转换图片');
    return { type: 'png', data: new Uint8Array(await png.arrayBuffer()), width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadPicture(src: string, basePath?: string | null): Promise<Picture | undefined> {
  if (!basePath || !src || src.length > 4096) return;
  const path = decodeURIComponent(src.split(/[?#]/, 1)[0]).replaceAll('\\', '/');
  if (path.startsWith('/') || path.includes(':') || path.split('/').includes('..')) return;
  const extension = /\.(\w+)$/.exec(path)?.[1].toLowerCase();
  if (!extension || !Object.hasOwn(IMAGE_TYPES, extension)) return;
  const data = await tauri.readDocumentImage(basePath, src);
  if (!data.byteLength || data.byteLength > MAX_IMAGE_BYTES) return;
  return decodePicture(new Blob([data], { type: IMAGE_TYPES[extension] }));
}

export type DrawPicture = (node: JSONContent, maxWidth: number) => ImageRun | undefined;

// 逐张解码，避免同时分配多张大图的画布。缓存仅在本次导出中生效。
export async function preparePictures(
  doc: JSONContent,
  basePath?: string | null,
): Promise<DrawPicture> {
  const pictures = new Map<string, Picture | undefined>();
  let remaining = MAX_MEDIA_BYTES;
  async function visit(node: JSONContent) {
    if (node.type === 'image') {
      const src = node.attrs?.src;
      if (typeof src !== 'string' || pictures.has(src) || !remaining) return;
      const image = await loadPicture(src, basePath).catch(() => undefined);
      if (image && image.data.byteLength <= remaining) {
        pictures.set(src, image);
        remaining -= image.data.byteLength;
      } else {
        pictures.set(src, undefined);
      }
    }
    for (const child of node.content ?? []) await visit(child);
  }
  await visit(doc);

  let id = 0;
  return (node, maxWidth) => {
    const picture = pictures.get(node.attrs?.src);
    if (!picture) return;
    const { width, height, data, type } = picture;
    const scale = Math.min(1, maxWidth / width, 900 / height);
    const name = `图片 ${++id}`;
    return new ImageRun({
      type,
      data,
      transformation: {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
      },
      altText: { id: String(id), name, description: node.attrs?.alt || name },
    });
  };
}
