/** 由 Vite 解析本地词典的地址，拼写检查 Worker 读取并解码为 UTF-8 文本。 */
import enAff from './en_US.aff?url';
import enDic from './en_US.dic?url';
// `dictionary-zh-cn` is not on npm; the Chinese language is wired in
// settings as a placeholder for v0.5+ — see UpdaterPanel TODO. We keep
// `zhAff` / `zhDic` typed as string? so future code can opt-in.
import zhAff from './zh_CN.aff?url';
import zhDic from './zh_CN.dic?url';

type Dictionary = {
  aff: string;
  dic: string;
};

interface DictionaryUrls {
  aff: string;
  dic: string;
}

const TABLES: Record<string, DictionaryUrls> = {
  'en-US': { aff: enAff, dic: enDic },
  'zh-CN': { aff: zhAff, dic: zhDic },
};

async function fetchText(url: string): Promise<string> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Failed to load dictionary asset ${url}: ${resp.status}`);
  // nspell 调用 toString('utf8')。浏览器的 Uint8Array 会变成逗号分隔的数字串。
  return resp.text();
}

/**
 * Returns a Dictionary ready for `nspell(...)`.
 * Throws when the requested language has no bundled dictionary.
 */
export async function getDictionary(lang: string): Promise<Dictionary> {
  const urls = TABLES[lang];
  if (!urls) {
    throw new Error(
      `No dictionary registered for language "${lang}". Supported: ${Object.keys(TABLES).join(', ')}`,
    );
  }
  // Parallel fetch — aff is small (~3 KB) so the roundtrip is dominated
  // by dic, but running them concurrently still saves a few ms on slow
  // connections.
  const [aff, dic] = await Promise.all([fetchText(urls.aff), fetchText(urls.dic)]);
  return { aff, dic };
}

/** Public list of supported language codes — used by Settings UI. */
export const SUPPORTED_LANGUAGES: ReadonlyArray<string> = Object.keys(TABLES);
