<h1 align="center"><img src="./src/assets/sharkmd-logo.svg" width="44" height="44" align="absmiddle" alt="">&nbsp;sharkmd</h1>

<p align="center">
  <strong>所见即所得的 Markdown 编辑器，一键导出可编辑的 Word 文档。</strong><br>
  免费开源 · 本地保存 · 离线写作 · 无需账号
</p>

<p align="center">
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64-setup.exe"><img src="./docs/readme/windows.svg" width="184" height="54" alt="下载 Windows x64 版 EXE"></a>
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_universal.dmg"><img src="./docs/readme/macos.svg" width="184" height="54" alt="下载 macOS 通用版 DMG"></a>
  <a href="https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.AppImage"><img src="./docs/readme/linux.svg" width="184" height="54" alt="下载 Linux x64 版 AppImage"></a>
</p>

<p align="center">
  <a href="https://github.com/kujirashark/sharkmd/releases/tag/v0.4.3">v0.4.3</a> ·
  <a href="#安装说明">其他安装包</a> ·
  <a href="https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx">下载 Word 样例</a> ·
  <a href="./CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/kujirashark/sharkmd">⭐ Star</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/workspace-dark.png">
  <img src="./docs/readme/workspace-light.png" width="100%" alt="sharkmd 工作区：同时打开三份文档，在技术方案中直接查看 Mermaid 流程图">
</picture>

<p align="center">
  <a href="./docs/readme/workspace-light.png">浅色界面</a> ·
  <a href="./docs/readme/workspace-dark.png">深色界面</a> ·
  <a href="./docs/samples/technical-proposal.md">查看图中的技术方案</a>
</p>

## 从 Markdown 到 Word

把 `.md` 拖进窗口，选择 **文件 → 导出为 Word (.docx)…**。本机无需安装 Office。你保留 Markdown 原稿，收件人可以在 Word 或 WPS 里继续修改。

[![Microsoft Word 中的周报实测截图：分级标题、加粗文字和四列表格](./docs/readme/word-table.png)](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx)

**[查看 Markdown 原稿](./docs/samples/book-club.md) → [下载 Word 成稿 · 9.3 KB](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx)**

上图截自 Microsoft Word。用 v0.4.3 导出的这份周报保留了标题层级和加粗格式，表格有 3 行 4 列，每个单元格都能单独编辑。

## 写作与开发

| 场景             | 在编辑器里试一试                                                                                           |
| :--------------- | :--------------------------------------------------------------------------------------------------------- |
| **写周报**       | 输入 `#` 加空格开始标题，勾选任务，直接编辑[周报里的进度表](./docs/samples/weekly-report.md)。             |
| **写技术方案**   | 用 Shiki 高亮代码，在同一页渲染 [Mermaid 流程图](./docs/samples/technical-proposal.md)，双击图表编辑源码。 |
| **整理研究笔记** | 用 KaTeX 排版[行内与独立公式](./docs/samples/paper.md)，从大纲跳到对应章节。                               |
| **维护项目文档** | 用 `Ctrl+Shift+F` 跨文件搜索[接口字段](./docs/samples/table-heavy.md)，用 `Ctrl+D` 多选同名词一起修改。    |

**文件始终在自己的目录里。** 直接打开已有文件夹，多标签切换，编辑时自动保存，意外退出可恢复草稿。支持 UTF-8、带 BOM 的 UTF-16 和 GBK，保存时保留原换行方式。

<details>
<summary><strong>导出格式与平台支持</strong></summary>

| 格式         | 平台                  | 导出效果                                                                                    |
| :----------- | :-------------------- | :------------------------------------------------------------------------------------------ |
| Word `.docx` | Windows、macOS、Linux | 原生 OOXML，保留标题、表格、加粗和代码块。公式与 Mermaid 图按源码输出，图片以文字说明代替。 |
| HTML         | Windows、macOS、Linux | 用浏览器打开，支持代码高亮和数学公式排版。                                                  |
| PDF          | Windows               | 通过 WebView2 在本机生成多页 PDF。其他平台可先导出 HTML，再用浏览器打印为 PDF。             |

</details>

<details>
<summary><strong>常用快捷键</strong></summary>

| 操作                               | Windows / Linux                           |
| :--------------------------------- | :---------------------------------------- |
| 新建、打开、保存、关闭标签         | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+W` |
| 加粗、斜体、插入链接               | `Ctrl+B` / `Ctrl+I` / `Ctrl+K`            |
| 一级、二级、三级标题               | `Ctrl+1` / `Ctrl+2` / `Ctrl+3`            |
| 查找替换、跨文件搜索               | `Ctrl+F` / `Ctrl+Shift+F`                 |
| 选中下个匹配、添加光标、退出多光标 | `Ctrl+D` / `Alt+单击` / `Esc`             |

</details>

## 安装说明

- **Windows x64**　[EXE 安装程序](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64-setup.exe)（约 12 MB） · [MSI 安装包](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64_en-US.msi)
- **macOS**　[通用 DMG](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_universal.dmg)，适用于 Apple 芯片和 Intel
- **Linux x64**　[AppImage](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.AppImage) · [Debian / Ubuntu 安装包](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.deb)

> v0.4.3 安装包尚未签名，系统可能提示。请核对文件来源，所有正式版均在 [GitHub Releases](https://github.com/kujirashark/sharkmd/releases/latest) 发布。

**隐私**　编辑、保存和导出均在本机完成，文档内容不会上传。匿名统计默认关闭。开发版首次启动时可选「仅本地使用」，之后可在「帮助 → 隐私设置」里更改。

## 开源与贡献

核心代码采用 [MIT 许可证](./LICENSE)，基础编辑和导出永久免费。`sharkmd` 名称、图标及独立 Pro 组件不在 MIT 授权范围内。

<details>
<summary><strong>从源码运行</strong> · Tauri 2 / Rust / React / TypeScript / TipTap</summary>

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
pnpm test:e2e                # Playwright：Windows 默认使用 Edge，其他平台需安装 Chromium
cargo test --manifest-path src-tauri/Cargo.toml
pnpm verify:open-core        # 开源源码边界检查
pnpm tauri build             # 类型检查、前端构建与桌面打包
pnpm verify:open-core:dist   # 构建产物检查
```

[Markdown 与编辑器桥接](./src/editor/bridge/) · [文档导出](./src/export/) · [桌面文件操作](./src-tauri/src/commands/) · [开源边界](./docs/open-core-isolation.md)

欢迎从独立分支提交 PR，附上复现步骤和回归测试。技术背景见[产品路线图](./docs/product-roadmap-v0.2.md)和[需求与隐私设计](./docs/sharkmd-prd-v1.1.md)。

</details>

如果 sharkmd 帮你省下了重新排版的时间，欢迎点一下仓库右上角的 **⭐ Star**。遇到导出差异，欢迎附上脱敏后的 Markdown 片段[提交 Issue](https://github.com/kujirashark/sharkmd/issues/new)。
