<h1 align="center"><img src="./src/assets/sharkmd-logo.svg" width="46" height="46" align="absmiddle" alt="">&nbsp;sharkmd</h1>

<p align="center">
  <strong>用 Markdown 写，把可编辑的 Word 发给同事。</strong><br>
  所见即所得的开源 Markdown 编辑器 · 本地文件 · 离线可用 · 无需账号
</p>

<p align="center">
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_x64-setup.exe"><img src="./docs/readme/windows.svg" width="184" height="54" alt="下载 Windows x64 安装程序"></a>
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_universal.dmg"><img src="./docs/readme/macos.svg" width="184" height="54" alt="下载 macOS 通用 DMG"></a>
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_amd64.AppImage"><img src="./docs/readme/linux.svg" width="184" height="54" alt="下载 Linux x64 AppImage"></a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx"><strong>下载 Word 样例</strong></a> · <a href="./docs/samples/book-club.md">查看原稿</a> · <a href="#安装与更新">其他安装包</a> · <a href="./docs/guide.md">使用指南</a>
</p>

<a href="./docs/samples/">
  <picture>
    <source media="(max-width: 600px)" srcset="./docs/readme/word-table.png">
    <img src="./docs/readme/markdown-to-word.png" width="100%" alt="同一份读书会周报：Markdown 的标题、加粗和场次表格，导出后在 Microsoft Word 中仍可编辑">
  </picture>
</a>

## 从 `.md` 到可编辑的 `.docx`

把 `周报.md` 拖进 sharkmd，选择 **文件 → 导出为 Word (.docx)…**。本机无需安装 Office。你可以继续用 Markdown 维护原稿，同事可以用 Word 或 WPS 逐格修改表格。

**不用安装 sharkmd 就能试。** 打开 [Word 样例](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx)，把周日下午的报名人数从 `6` 改为 `8`。对照 [Markdown 原稿](./docs/samples/book-club.md)，看看标题、加粗和表格保留得怎么样。两份文件独立保存，Word 中的修改不会自动写回原稿。

三份样例均由 v0.4.4 导出，已在 Microsoft Word 16 和 WPS 12 中核对。公式与 Mermaid 图按源码导出，图片用文字说明代替，任务用复选框字符表示。

**开发版预览：在 Word 里改公式。** [下载均方根笔记](./docs/samples/math-notes.docx) · [对照原稿](./docs/samples/math-notes.md)。在 Word 或 WPS 里点进第一条公式，把读数从 `3` 改成 `5`。这份样例包含 12 条可编辑公式，支持范围见[使用指南](./docs/guide.md#开发版在-word-里编辑公式)。v0.4.4 安装包尚未包含这项导出功能。

<details>
<summary><strong>再看两份实测成稿：带任务的周报、带代码的技术方案</strong></summary>

| 看什么                 | Markdown 原稿                                    | Word 成稿                                                                                                      |
| ---------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| 任务、引用、进度表     | [工作周报](./docs/samples/weekly-report.md)      | [下载 DOCX](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/weekly-report.docx)      |
| 编号、代码、流程图源码 | [技术方案](./docs/samples/technical-proposal.md) | [下载 DOCX](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/technical-proposal.docx) |

</details>

## 写技术方案时，在正文里看图和代码

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/workspace-dark.png">
  <img src="./docs/readme/workspace-light.png" width="100%" alt="sharkmd 编辑器：左侧是本地文件夹，右侧打开技术方案，Mermaid 流程图和表格直接显示在正文里">
</picture>

<p align="center"><a href="./docs/readme/workspace-light.png">浅色大图</a> · <a href="./docs/readme/workspace-dark.png">深色大图</a> · <a href="./docs/samples/technical-proposal.md">图中的技术方案</a></p>

- **改流程图**：双击 Mermaid 图编辑源码。单击高亮的代码块就能改代码，移开光标后恢复 Shiki 高亮。[复制示例](./docs/guide.md#把代码和设计思路写在一起)
- **写研究笔记**：用 KaTeX 排版行内和独立公式，双击公式继续编辑 LaTeX。[查看公式效果](./docs/readme/formula.png) · [打开研究笔记](./docs/samples/paper.md)
- **批量改字段名**：在[接口文档](./docs/samples/table-heavy.md)的首段选中 `documentId`，按 `Ctrl+D` 追加选中表格里的同名字段。输入 `noteId`，两处一起改名。[跨文件查找](./docs/guide.md#在一组文档中修改同一个字段)

## 直接打开已有的笔记目录

文件保留在你选的文件夹里，可以继续用 Git 管理。编辑器支持多标签、自动保存、草稿恢复和离线英文拼写检查。首次启动可以选择「仅本地使用」。[保存与恢复](./docs/guide.md#自动保存与草稿恢复) · [隐私说明](./docs/guide.md#常见问题)

除了 Word，还可以导出带代码高亮和公式排版的 **HTML**。Windows 支持直接导出多页 **PDF**；macOS 和 Linux 可用浏览器打开 HTML 后打印为 PDF。[各格式的支持范围](./docs/guide.md#导出格式)

## 安装与更新

**[v0.4.4](https://github.com/kujirashark/sharkmd/releases/tag/v0.4.4)** 修复了 Word 列表编号与引用漏字、跨文件搜索定位、多光标连续输入和英文拼写检查。[完整更新日志](./CHANGELOG.md)

| 系统                       | 下载                                                                                                                                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows x64                | [EXE 安装程序](https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_x64-setup.exe) · [MSI](https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_x64_en-US.msi) |
| macOS · Apple 芯片及 Intel | [通用 DMG](https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_universal.dmg)                                                                                                          |
| Linux x64                  | [AppImage](https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_amd64.AppImage) · [DEB](https://github.com/kujirashark/sharkmd/releases/download/v0.4.4/sharkmd_0.4.4_amd64.deb)        |

安装包未签名，系统可能限制安装或启动。请从 [GitHub Releases](https://github.com/kujirashark/sharkmd/releases/latest) 下载并核对 SHA-256 校验值。升级前请先保存文档。

## 参与开发

核心代码采用 [MIT 许可证](./LICENSE)。`sharkmd` 名称、图标和独立 Pro 组件不在 MIT 授权范围内。

<details>
<summary><strong>从源码运行 · Tauri 2、Rust、React、TypeScript、TipTap</strong></summary>

准备 Node.js ≥ 20.10、pnpm 9、Rust 稳定版和 [Tauri 2 平台依赖](https://v2.tauri.app/zh-cn/start/prerequisites/)。

```bash
git clone https://github.com/kujirashark/sharkmd.git
cd sharkmd
pnpm install --frozen-lockfile
pnpm tauri dev
```

```bash
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:e2e                # Windows 默认使用 Edge，其他平台需安装 Chromium
cargo test --manifest-path src-tauri/Cargo.toml
pnpm verify:open-core
pnpm tauri build
pnpm verify:open-core:dist
```

从 [Markdown 转换](./src/editor/bridge/)、[编辑器扩展](./src/editor/extensions/)、[文档导出](./src/export/) 或 [桌面文件操作](./src-tauri/src/commands/) 开始阅读。提交 PR 时请附上复现步骤和回归测试。[开源边界](./docs/open-core-isolation.md) · [产品路线图](./docs/product-roadmap-v0.2.md)

</details>

如果你也经常收到「能发一份 Word 吗？」，欢迎给 **sharkmd** 点一颗 **Star**，或把[原稿和成稿](./docs/samples/)发给一起写文档的人。

遇到格式丢失，请在 [Issues](https://github.com/kujirashark/sharkmd/issues/new) 附上系统、软件版本和一段能复现问题的脱敏 Markdown。
