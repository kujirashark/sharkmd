<div align="center">

# sharkmd

**本地优先的 Markdown 编辑器 —— 用 Markdown 写，一键交出能直接提交的 Word**

[![status](https://img.shields.io/badge/version-0.4.3-blue)](https://github.com/kujirashark/sharkmd/releases) [![platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey)](https://github.com/kujirashark/sharkmd/releases) [![license](https://img.shields.io/badge/license-MIT-green)](./LICENSE)

[下载安装包](https://github.com/kujirashark/sharkmd/releases) · [快速上手](#-快速开始) · [特性一览](#-为什么选-sharkmd) · [路线图](#-roadmap)

</div>

---

## 🎯 这是什么

sharkmd 是一款**所见即所得**的本地 Markdown 编辑器：键入即渲染，不需要预览模式切换；所有文件保存在你自己的磁盘上，不登录、不上云。

它的差异化在「交付」：写完的 `.md` 可以一键导出为 **Word（真 OOXML，Word 2016+ / WPS 直接打开）**、PDF、HTML——专为「用 Markdown 写，但必须交 Word」的场景设计：周报、方案、论文、技术文档。

> 核心编辑器**永久免费开源（MIT）**。未来规划的付费能力只针对文档交付增强（中文模板、批量导出等），详见[路线图](#-roadmap)。

## ✨ 为什么选 sharkmd

| | 能力 |
|---|---|
| ✍️ **所见即所得** | 键入 `# ` 立即变标题、`**词**` 立即加粗，Typora 式即时渲染，无编辑/预览双栏切换 |
| 📤 **一键交付 Word** | 真 OOXML（ECMA-376）导出，Word 2016+ / WPS / LibreOffice / Google Docs 直接打开，保留标题、表格、代码块样式 |
| 📄 **离线 PDF** | WebView2 原生导出，无弹窗、100% 离线、路径任意 |
| 🔢 **专业排版元素** | KaTeX 数学公式、Mermaid 流程图、Shiki 代码高亮（VSCode 同款主题）、GFM 任务列表 |
| 🗂 **多文件工作流** | 多标签页 + 文件树 + 大纲跳转 + 跨文件搜索 + 图片面板（粘贴自动存 `assets/`） |
| 💾 **数据可靠** | 300ms 自动保存、原子写盘、崩溃恢复、外部修改检测 |
| 🛡 **隐私优先** | 文档永不上传；匿名统计默认关闭，同意前零采集零出网，可随时关闭 |
| 🎨 **浅色与深色主题** | 海岸主题首页，支持拖入 Markdown 文件直接打开，工具栏、侧栏和弹窗跟随主题切换 |

### 适用人群

- **用 Markdown 写、必须交 Word 的人** —— 周报、标书、论文、项目文档
- **写技术文档的开发者** —— 代码高亮、Mermaid、数学公式、多文件管理
- **在意数据归属的写作者** —— 纯本地文件，没有账号、没有锁定

### 与同类产品对比

| 特性 | sharkmd | Typora | Obsidian | Mark Text | VSCode |
|------|:---:|:---:|:---:|:---:|:---:|
| 所见即所得（无模式切换） | ✅ | ✅ | ⚠️ 预览 | ✅ | ❌ 双栏 |
| Word 导出（真 OOXML） | ✅ | ⚠️ 需 Pandoc | ⚠️ | ❌ | ⚠️ |
| 离线 PDF 导出 | ✅ | ✅ | ⚠️ | ✅ | ⚠️ |
| 多标签 / 多文件 | ✅ | ⚠️ 单文档 | ✅ | ⚠️ | ✅ |
| 实时渲染 | ✅ | ✅ | ❌ | ✅ | ❌ |
| KaTeX / Mermaid / Shiki | ✅ | ✅ | ⚠️ 部分 | ❌ | ⚠️ 插件 |
| 自动保存 + 崩溃恢复 | ✅ | ✅ | ⚠️ | ❌ | ⚠️ |
| 价格 | **免费 + MIT** | $15 买断 | 免费（同步付费） | 免费 | 免费 |

---

## 📦 快速开始

### 方式一：下载安装包（推荐）

前往 [Releases](https://github.com/kujirashark/sharkmd/releases) 下载对应平台安装包：

| 平台 | 文件 |
|---|---|
| Windows | `sharkmd_x.y.z_x64-setup.exe` 或 `.msi` |
| macOS / Linux | 见 Release 附件（`.dmg` / `.AppImage` / `.deb`） |

> Windows 安装包暂未签名，SmartScreen 首次运行可能提示，点击「更多信息 → 仍要运行」。

### 方式二：源码运行

```bash
git clone https://github.com/kujirashark/sharkmd.git
cd sharkmd
pnpm install
pnpm tauri dev        # 开发模式（首次编译 Rust 约 2-3 分钟）
pnpm tauri build      # 打包安装器
```

<details>
<summary><b>环境要求（源码运行）</b></summary>

| 工具 | 版本 | 说明 |
|---|---|---|
| Node.js | ≥ 20.10 | |
| pnpm | 9.x | 由 `packageManager` 字段自动固定 |
| Rust | ≥ 1.75 | Tauri 2 后端 |
| Windows | WebView2 + MSVC Build Tools | |
| macOS | Xcode Command Line Tools | `xcode-select --install` |
| Linux | webkit2gtk-4.1 等 | `sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf build-essential libxdo-dev libssl-dev` |

</details>

---

## 📸 界面

![sharkmd 主界面](./docs/screenshots/01-main.png)

*菜单栏 + 多标签 + 侧栏（文件/大纲/图片）+ 工具栏 + 状态栏，所见即所得。*

![sharkmd v0.2 — 任务列表 + KaTeX](./docs/screenshots/v0.2-main.png)

*GFM 任务列表、KaTeX 公式实时渲染；Mermaid 图表与 Shiki 代码高亮同样开箱即用。*

<details>
<summary><b>界面布局说明</b></summary>

```
┌─ 菜单栏 (文件 / 编辑 / 段落 / 格式 / 视图 / 主题 / 帮助) ──────────┐
├─ Tabs: [123.md] [456.md●] [data.md] ─────────────────────────────┤
├─ 文件/大纲 ─┬─ 工具栏 ─────────────────────────────────────────┤
│  ▼ docs     │  H1 H2 H3 | B I S </> | • 1. " | 🔗 ⊞ ``` 🖼     │
│    a.md     │  ────────────────────────────────────────────────│
│    b.md     │  # 键入即渲染，无预览切换                          │
├─────────────┴─ 状态栏 ──────────────────────────────────────────┤
│ ✓ 已自动保存 | 路径 | 词数 | Ln, Col | UTF-8                     │
└──────────────────────────────────────────────────────────────────┘
```

</details>

<details>
<summary><b>常用快捷键</b></summary>

| 快捷键 | 动作 | | 输入 | 渲染为 |
|---|---|---|---|---|
| `Ctrl+B` / `I` / `K` | 加粗 / 斜体 / 链接 | | `# ` | H1 |
| `Ctrl+F` | 查找替换（支持正则） | | `**text**` | 粗体 |
| `Ctrl+D` | 多光标选中下一匹配 | | `` `code` `` | 行内代码 |
| `Ctrl+1/2/3` | H1 / H2 / H3 | | `- ` / `1. ` | 列表 |
| `Ctrl+O` / `N` / `S` / `W` | 打开 / 新建 / 保存 / 关闭标签 | | `> ` / ` ``` ` / `---` | 引用 / 代码块 / 分割线 |

</details>

---

## 🔒 隐私承诺

- **文档永不上传** —— 编辑、导出、保存全在本机完成，不上传文档内容、文件名或路径
- **统计默认关闭** —— 匿名统计默认未启用，明示同意前不采集、不排队、不出网；拒绝后功能完整可用
- **可关闭可重置** —— 匿名 ID 与任何账号、设备指纹、文档路径无关，可一键重置
- **字段白名单** —— 事件体只允许固定字段，未知字段与超长值一律裁剪，并有自动化用例断言「零文档内容出网」

实现与审计口径见 `docs/sharkmd-prd-v1.1.md` 第 10 章。

---

## 🛣 Roadmap

定位：**AI 起草 → 人工定稿 → 一键交付可提交的 Word**。核心编辑器永久免费，收费只针对交付增强。

### ✅ 已完成（v0.1 ~ v0.4.3）
- **v0.1 MVP**：完整 Markdown 所见即所得编辑体验
- **v0.2**：任务列表 / KaTeX / Mermaid / Shiki + HTML/PDF/真 OOXML DOCX 三格式导出 + 多光标 + 图片面板
- **v0.3**：跨文件搜索、i18n、列选择、三平台打包
- **v0.4**：英文拼写检查、应用内更新检查
- **v0.4.1**：open-core 隔离基座与匿名埋点 SDK（默认关闭）
- **v0.4.2**：「纸感精致」双主题 UI——浅色暖纸默认、深靛蓝主色、石墨暖灰深色主题
- **v0.4.3**：外部文件打开、原编码保存、草稿保护、海岸主题首页和多页 PDF 导出修复

### 🚧 v0.5（验证版 · 免费）
- [ ] 首启隐私开关 UI、埋点接收端与数据看板
- [ ] 三平台签名与公证、依赖许可证清单
- [ ] 10 位真实用户访谈与需求验证

### 🎯 v1.0（首个收费版 · 文档交付专家）
- [ ] 中文 Word 模板与排版（≥3 套模板、页眉页脚/目录、代码块保真）
- [ ] 批量导出与交付包（`.md` + `.docx` + `.pdf` + `assets/` 一键打包）
- [ ] Pro 一次性买断（¥19 / ¥29 / ¥49）与离线激活
- [ ] 国内支付与发票 / 海外代收

### 🌌 v1.1+（另行立项）
模板市场 · 团队授权 · 可选云同步 · BYOK AI 起草与润色

### ⛔ 明确不做
协同编辑、移动端、通用插件平台、云笔记、文档上云、自建大模型推理。

> 完整决策依据、定价反推与风险登记册见 `docs/product-roadmap-v0.2.md`；需求验收见 `docs/sharkmd-prd-v1.1.md`。

---

## 💛 支持

Pro 尚未开售，项目暂不启用收款渠道。当前最有效的支持：**点个 Star ⭐**、提 Issue 反馈真实使用场景，或分享给「用 Markdown 写、必须交 Word」的人。

---

## 🛠 开发者专区

<details>
<summary><b>架构与数据流</b></summary>

```
┌─────────────────────────────────────────┐
│  Tauri 2 (Rust)                          │
│   ├─ commands/fs       读写·监听·资产    │
│   ├─ commands/print    PDF (WebView2)    │
│   ├─ commands/draft    崩溃恢复          │
│   └─ commands/settings 主题·目录         │
└──────────────────┬──────────────────────┘
                   │ Tauri IPC (typed)
┌──────────────────▼──────────────────────┐
│  React 18 + TypeScript                   │
│   ├─ editor/    TipTap + MDAST 双向桥接  │
│   ├─ export/    HTML / PDF / DOCX        │
│   ├─ telemetry/ 匿名埋点 · 可关闭        │
│   ├─ pro/       open-core 单接缝 (no-op) │
│   └─ app/       壳层 + 布局 + 状态栏     │
└─────────────────────────────────────────┘
```

桥接核心：`.md` ↔ MDAST（unified/remark）↔ TipTap JSON，22 个 roundtrip 黄金测试保证 parse → serialize 无损。

</details>

<details>
<summary><b>测试</b></summary>

```bash
pnpm test                    # Vitest 全量（编辑器桥接/导出/埋点/组件）
pnpm verify:open-core        # open-core 源码侧边界校验（CI 硬门禁）
pnpm verify:open-core:dist   # 构建产物校验
pnpm test:e2e                # Playwright E2E（需 tauri-driver）
cargo test --manifest-path src-tauri/Cargo.toml
```

`verify:open-core` 检查私有 Pro 代码与凭证不混入开源树、开源构建未被注入 Pro；规则见 `docs/open-core-isolation.md`。

</details>

<details>
<summary><b>贡献</b></summary>

1. Fork → `git checkout -b feat/your-feature`
2. 写测试 + 实现，`pnpm test` 与 `cargo test` 全过，`pnpm exec tsc --noEmit` 无错误
3. 提交信息遵循 Conventional Commits：`feat:` / `fix:` / `chore:` / `docs:` / `test:` / `style:` / `refactor:`
4. 推分支并开 PR

</details>

<details>
<summary><b>故障排查</b></summary>

- **`pnpm tauri dev` 启动失败**：端口 1420 被占用 → `netstat -ano | grep 1420` 杀占用进程；Cargo 编译失败 → 检查 crates.io 网络；WebView2 缺失 → 安装 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)
- **编辑器空白**：看 DevTools（F12）Console 报错；完全重启 `pnpm tauri dev`（勿依赖 HMR）
- **Rust 编译慢/卡**：首次全量编译 2-10 分钟属正常；`cargo clean` 后重试

</details>

<details>
<summary><b>目录结构</b></summary>

```
sharkmd/
├─ src/                  # React 前端
│  ├─ app/               # 壳层：布局/菜单/状态栏
│  ├─ editor/            # TipTap 核心 + MDAST↔TipTap 桥接 + 扩展
│  ├─ export/            # HTML / PDF / DOCX 导出
│  ├─ telemetry/         # 匿名埋点（白名单/可关闭/离线队列）
│  ├─ pro/               # open-core 单接缝契约（MIT，仅 no-op）
│  ├─ theme/             # 主题令牌与组件样式
│  ├─ tabs/ sidebar/     # 多标签 + 文件树/大纲/图片
│  ├─ autosave/ crash-recovery/
│  └─ tauri/             # IPC 客户端
├─ src-tauri/            # Rust 后端（fs/print/draft/settings 命令）
├─ scripts/
│  └─ verify-open-core.mjs   # 边界扫描（CI 门禁）
├─ docs/                 # PRD / roadmap / 隔离方案 / 设计文档
├─ .github/workflows/    # CI / release（含 open-core 门禁）
└─ LICENSE               # MIT（仅开源核心）
```

</details>

## 📜 License

开源核心采用 **MIT**（[LICENSE](./LICENSE)），© kujirashark。**现有全部编辑能力与基础导出永久免费。**

Pro / 商业组件**不在本仓库、不在 MIT 授权范围内**；`sharkmd` 名称与图标不随 MIT 授权。开源树只保留 `ProBridge` 契约与 no-op 空实现，私有实现独立仓库构建期注入，CI 与 Release 强制扫描。授权边界见 `docs/product-roadmap-v0.2.md` 第六章与 `docs/open-core-isolation.md`。

## 🙏 致谢

[Tauri](https://tauri.app/) · [TipTap](https://tiptap.dev/) · [unified / remark](https://github.com/remarkjs/remark) · UX 灵感来自 [Typora](https://typora.io/)

---

> 产品与工程文档索引：`docs/product-roadmap-v0.2.md`（决策/路线）→ `docs/sharkmd-prd-v1.1.md`（当前需求）→ `docs/sharkmd-prd-review-r1.md`（评审收口）→ `docs/open-core-isolation.md`（隔离方案）。
