#!/usr/bin/env node
/**
 * open-core 边界校验（PRD v1.1 FR-14 / 13.4 / TC-14b，评审 EN-01）
 *
 * 零依赖 Node ESM 脚本，CI 与本地同一套判定：
 *   node scripts/verify-open-core.mjs               源码侧校验
 *   node scripts/verify-open-core.mjs --dist        追加 dist/ 产物与构建清单校验
 *   node scripts/verify-open-core.mjs --self-test   扫描规则自检（合成正/负例，不落盘）
 *   --json          机器可读输出
 *   --allow-pro     仅私有 Pro runner 使用；允许 SHARKMD_PRO_ENTRY 与 pro 构建清单
 *
 * 退出码：0 通过 / 1 存在违规 / 2 参数或运行环境错误
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALID_FLAGS = new Set(['--dist', '--json', '--allow-pro', '--self-test']);
const flags = new Set(process.argv.slice(2));

const invalid = [...flags].filter((flag) => !VALID_FLAGS.has(flag));
if (invalid.length > 0) {
  console.error(`未知参数：${invalid.join(', ')}`);
  process.exit(2);
}

const withDist = flags.has('--dist');
const asJson = flags.has('--json');
const allowPro = flags.has('--allow-pro');
const selfTest = flags.has('--self-test');

/** 禁止进入开源仓库的路径（已跟踪 + 未忽略的未跟踪文件都要查）。 */
const FORBIDDEN_PATH_RULES = [
  { id: 'PRIVATE_TREE', re: /^pro\//i },
  { id: 'PRIVATE_DIR', re: /(^|\/)private\//i },
  { id: 'SECRETS_DIR', re: /(^|\/)secrets?\//i },
  { id: 'ENV_FILE', re: /(^|\/)\.env(\.|$)/i },
  { id: 'KEY_MATERIAL', re: /\.(pem|p12|pfx|key|jks|keystore|mobileprovision)$/i },
  { id: 'SECRET_CONFIG', re: /\.secret\.(json|ya?ml|ts|js|mjs|cjs)$/i },
  { id: 'SIGNING_MATERIAL', re: /(^|\/)signing[-_]?(keys?|certs?|materials?)\//i },
];

/** 源码/产物内容特征。规则刻意精确到「赋值 / 调用 / 业务动作键」，避免误伤白名单字符串数组。 */
const CONTENT_RULES = [
  { id: 'PRO_MARKER', re: /__SHARKMD_PRIVATE__/ },
  { id: 'PRIVATE_KEY_LITERAL', re: /BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY/ },
  {
    id: 'CHANNEL_CREDENTIAL',
    re: /\b(?:mch_?id|app_?secret|api_?secret|private_?key|client_?secret|tauri_signing_private_key|apple_signing_identity)\b\s*[:=]/i,
  },
  { id: 'CHANNEL_NAME', re: /\b(?:wechatpay|wxpay|alipay|weixin_pay)\b/i },
  { id: 'BUSINESS_ACTION_KEY', re: /\b(?:pay_confirm|license_issue|license_revoked|issuance_failed)\s*:/i },
  {
    id: 'PRO_IMPL_SYMBOL',
    re: /\b(?:issueLicense|revokeLicense|verifyActivationCode|createPaidOrder|confirmPayment|refundOrder)\s*\(/,
  },
  { id: 'PRO_INTERNAL_IMPORT', re: /@sharkmd\/pro\/(?!bridge\b)[A-Za-z0-9_./-]+/ },
];

/** 产物侧用同一套规则，但跳过 .map 里由压缩器产生的噪声规则（仍查私有标记与凭证）。 */
const DIST_RULE_IDS = new Set([
  'PRO_MARKER',
  'PRIVATE_KEY_LITERAL',
  'CHANNEL_CREDENTIAL',
  'CHANNEL_NAME',
  'BUSINESS_ACTION_KEY',
  'PRO_IMPL_SYMBOL',
  'PRO_INTERNAL_IMPORT',
]);

const REQUIRED_GITIGNORE = [
  '/pro/',
  '.env',
  '.env.*',
  '*.pem',
  '*.p12',
  '*.pfx',
  '*.key',
  '/secrets/',
];

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.rs', '.json', '.html']);
const ROOT_CONFIG_FILES = new Set([
  'vite.config.ts',
  'vitest.config.ts',
  'package.json',
  'tauri.conf.json',
]);
const DIST_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.json', '.map']);
const WALK_SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'coverage',
  'playwright-report',
  'test-results',
  'target',
  'gen',
]);

const violations = [];
const stats = { tracked: 0, visible: 0, sourceFiles: 0, distFiles: 0 };

function addViolation(kind, file, rule, line = null) {
  violations.push({ kind, file, rule, line });
}

function normalize(file) {
  return file.split(path.sep).join('/');
}

/** 内容规则命中检测；只返回规则 ID 与行号，不回显可能含凭证的原文。 */
function scanText(text, ruleIds = null) {
  const lines = text.split(/\r?\n/);
  const hits = [];
  for (const rule of CONTENT_RULES) {
    if (ruleIds && !ruleIds.has(rule.id)) continue;
    const re = new RegExp(rule.re.source, rule.re.flags.replace('g', '') + 'g');
    for (let i = 0; i < lines.length; i += 1) {
      if (re.test(lines[i])) {
        hits.push({ rule: rule.id, line: i + 1 });
        break;
      }
    }
  }
  return hits;
}

function gitFiles(args) {
  const output = execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return output.split('\0').filter(Boolean).map(normalize);
}

/** 无 git 时的降级遍历（保守跳过构建/依赖目录）。 */
function walkFallback(relativeDir, collected) {
  const absolute = path.join(ROOT, relativeDir);
  if (!fs.existsSync(absolute)) return collected;
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    const rel = normalize(path.join(relativeDir, entry.name));
    if (entry.isDirectory()) {
      if (WALK_SKIP_DIRS.has(entry.name)) continue;
      walkFallback(rel, collected);
    } else if (entry.isFile()) {
      collected.push(rel);
    }
  }
  return collected;
}

function listVisibleFiles() {
  try {
    return {
      tracked: gitFiles(['ls-files', '-z']),
      visible: gitFiles(['ls-files', '-z', '--cached', '--others', '--exclude-standard']),
      fallback: false,
    };
  } catch {
    return { tracked: [], visible: walkFallback('', []), fallback: true };
  }
}

function isSourceFile(file) {
  if (ROOT_CONFIG_FILES.has(file)) return true;
  if (!(file.startsWith('src/') || file.startsWith('src-tauri/src/'))) return false;
  return SOURCE_EXTENSIONS.has(path.extname(file).toLowerCase());
}

function checkPaths(files) {
  for (const file of files) {
    for (const rule of FORBIDDEN_PATH_RULES) {
      if (rule.re.test(file)) addViolation('path', file, rule.id);
    }
  }
}

function checkSourceContents(files) {
  for (const file of files) {
    if (!isSourceFile(file)) continue;
    const absolute = path.join(ROOT, file);
    if (!fs.existsSync(absolute)) continue;
    stats.sourceFiles += 1;
    const text = fs.readFileSync(absolute, 'utf8');
    for (const hit of scanText(text)) {
      addViolation('content', file, hit.rule, hit.line);
    }
  }
}

function checkGitignore() {
  const absolute = path.join(ROOT, '.gitignore');
  if (!fs.existsSync(absolute)) {
    addViolation('gitignore', '.gitignore', 'MISSING_FILE');
    return;
  }
  const lines = fs.readFileSync(absolute, 'utf8').split(/\r?\n/).map((l) => l.trim());
  for (const required of REQUIRED_GITIGNORE) {
    if (!lines.includes(required)) addViolation('gitignore', '.gitignore', `MISSING_${required}`);
  }
}

function checkEnvironment() {
  if (!allowPro && process.env.SHARKMD_PRO_ENTRY) {
    addViolation('environment', 'SHARKMD_PRO_ENTRY', 'PRO_ENTRY_SET_IN_OSS_MODE');
  }
}

function collectDistFiles(relativeDir, collected) {
  const absolute = path.join(ROOT, relativeDir);
  if (!fs.existsSync(absolute)) return collected;
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    const rel = normalize(path.join(relativeDir, entry.name));
    if (entry.isDirectory()) {
      collectDistFiles(rel, collected);
    } else if (entry.isFile() && DIST_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      collected.push(rel);
    }
  }
  return collected;
}

function checkDist() {
  const distDir = path.join(ROOT, 'dist');
  if (!fs.existsSync(distDir)) {
    addViolation('dist', 'dist/', 'DIST_MISSING');
    return;
  }

  const manifestPath = path.join(distDir, 'open-core-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    addViolation('dist', 'dist/open-core-manifest.json', 'MANIFEST_MISSING');
  } else {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const injected = manifest.proInjected === true;
      if (!allowPro && injected) addViolation('dist', 'dist/open-core-manifest.json', 'PRO_INJECTED_IN_OSS_BUILD');
      if (allowPro && !injected) addViolation('dist', 'dist/open-core-manifest.json', 'PRO_MANIFEST_EXPECTED');
      if (!['oss', 'pro'].includes(manifest.edition)) {
        addViolation('dist', 'dist/open-core-manifest.json', 'MANIFEST_EDITION_INVALID');
      }
    } catch {
      addViolation('dist', 'dist/open-core-manifest.json', 'MANIFEST_UNREADABLE');
    }
  }

  const files = collectDistFiles('dist', []);
  stats.distFiles = files.length;
  for (const file of files) {
    const absolute = path.join(ROOT, file);
    let text;
    try {
      text = fs.readFileSync(absolute, 'utf8');
    } catch {
      addViolation('dist', file, 'UNREADABLE');
      continue;
    }
    for (const hit of scanText(text, DIST_RULE_IDS)) {
      addViolation('dist-content', file, hit.rule, hit.line);
    }
  }
}

function runSelfTest() {
  const samples = [
    ['PRO_MARKER', 'const marker = "__SHARKMD_PRIVATE__";'],
    ['PRIVATE_KEY_LITERAL', '-----BEGIN RSA PRIVATE KEY-----'],
    ['CHANNEL_CREDENTIAL', 'const app_secret = "do-not-ship";'],
    ['CHANNEL_NAME', 'const gateway = wechatpay;'],
    ['BUSINESS_ACTION_KEY', 'const key = `license_issue:${orderId}`;'],
    ['PRO_IMPL_SYMBOL', 'issueLicense(orderId);'],
    ['PRO_INTERNAL_IMPORT', "import x from '@sharkmd/pro/template';"],
  ];
  for (const [expected, text] of samples) {
    const hits = scanText(text).map((h) => h.rule);
    if (!hits.includes(expected)) {
      addViolation('self-test', expected, 'RULE_NOT_TRIGGERED');
    }
  }
  const clean = [
    "import { getProBridge } from '@sharkmd/pro/bridge';",
    "export const FORBIDDEN_FIELD_KEYS = ['licenseKey', 'apiKey'];",
    'const bridge = getProBridge();',
    'export function isEnabled() { return false; }',
  ].join('\n');
  const cleanHits = scanText(clean);
  for (const hit of cleanHits) addViolation('self-test', 'clean-sample', `FALSE_POSITIVE_${hit.rule}`);
  stats.selfTestCases = samples.length + 1;
}

function main() {
  if (selfTest) runSelfTest();

  const { tracked, visible, fallback } = listVisibleFiles();
  stats.tracked = tracked.length;
  stats.visible = visible.length;
  stats.fallback = fallback;

  checkPaths(tracked);
  checkPaths(visible);
  checkGitignore();
  checkEnvironment();
  checkSourceContents(visible);
  if (withDist) checkDist();

  const ok = violations.length === 0;
  const report = {
    ok,
    mode: allowPro ? 'pro' : 'oss',
    checks: {
      paths: true,
      gitignore: true,
      environment: true,
      sourceContents: true,
      dist: withDist,
      selfTest,
    },
    stats,
    violations,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else if (ok) {
    console.log('open-core 校验通过 ✓');
    console.log(
      `  模式=${report.mode} 跟踪文件=${stats.tracked} 可见文件=${stats.visible} 源码扫描=${stats.sourceFiles}` +
        (withDist ? ` 产物扫描=${stats.distFiles}` : '') +
        (selfTest ? ` 规则自检=${stats.selfTestCases}` : '') +
        (fallback ? '（git 不可用，使用目录遍历降级）' : ''),
    );
  } else {
    console.error(`open-core 校验失败：${violations.length} 项违规`);
    for (const v of violations) {
      console.error(`  [${v.kind}] ${v.file}${v.line ? `:${v.line}` : ''} → ${v.rule}`);
    }
    console.error('  参见 docs/open-core-isolation.md 第五节');
  }
  process.exit(ok ? 0 : 1);
}

main();
