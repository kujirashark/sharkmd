<div align="center">

<img src="./src/assets/sharkmd-logo.svg" width="84" height="84" alt="sharkmd 的鲨鱼鳍与折页标志">

# sharkmd

**用 Markdown 写，导出一份同事能接着改的 Word。**

所见即所得的桌面编辑器。免费，无需注册，文件保存在自己的电脑上。

[![下载最新正式版](https://img.shields.io/github/v/release/kujirashark/sharkmd?style=for-the-badge&label=下载&color=126CF0&labelColor=163459)](https://github.com/kujirashark/sharkmd/releases/latest)
[![在 GitHub 上给 sharkmd 点 Star](https://img.shields.io/github/stars/kujirashark/sharkmd?style=for-the-badge&logo=github&label=Star&color=FFD166&labelColor=163459)](https://github.com/kujirashark/sharkmd)

**[下载 Windows、macOS 或 Linux 版](#下载与安装)**　·　[下载 Word 样例](./docs/samples/book-club.docx?raw=true)　·　[更新日志](./CHANGELOG.md)

[![sharkmd 编辑界面：左侧浏览文件，中间直接编辑排好版的 Markdown 文档](./docs/screenshots/current-main.png)](./docs/screenshots/current-main.png)

</div>

## 先试试导出的 Word

周报写好了，周日的读书会又多了两个人报名。你习惯写 Markdown，负责更新人数的同事习惯用 Word。

**[查看 Markdown 原稿](./docs/samples/book-club.md) → [下载同一份周报的 Word 版（约 10 KB）](./docs/samples/book-club.docx?raw=true)**

用 Word 或 WPS 打开这份由 sharkmd 导出的 `.docx`。试着把周日场的「已报名」从 **6** 改成 **8**，把「剩余座位」从 **18** 改成 **16**。表格可以逐格编辑，标题层级和加粗的重点也都保留了。

## 下载与安装

下表直达 **[v0.4.3 正式版](https://github.com/kujirashark/sharkmd/releases/tag/v0.4.3)** 的安装包。也可以查看 [最新版本](https://github.com/kujirashark/sharkmd/releases/latest) 和 [全部发行记录](https://github.com/kujirashark/sharkmd/releases)。

| 系统              | 下载安装包                                                                                                                                                                                                         | 怎么选                    |
| :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| **Windows** · x64 | [**下载 EXE**](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64-setup.exe) · [MSI](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64_en-US.msi)   | 个人安装选 EXE，约 12 MB  |
| **macOS**         | [**下载通用 DMG**](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_universal.dmg)                                                                                                    | Apple 芯片和 Intel 均适用 |
| **Linux** · x64   | [**下载 AppImage**](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.AppImage) · [DEB](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.deb) | Debian / Ubuntu 可选 DEB  |

> [!NOTE]
> 这些安装包尚未签名，首次安装或打开时系统可能提示。请核对下载来源为本仓库的 GitHub Releases。

## 从第一行到第一份 Word

1. **打开文档。** 把 `.md` 文件拖进窗口，或在首页点「新建文件」。有现成的笔记目录？点「打开文件夹」就能接着写。
2. **直接写。** 输入 `#` 再按空格，写下标题。输入 `-` 再按空格，列出本周进展。格式就在光标所在的位置显示。
3. **发给同事。** 选择 **文件 → 导出为 Word (.docx)…**，选好保存位置。原来的 `.md` 留在本地，下周还能接着用。

还想试点别的？打开一份样例，看看自己的文档会是什么样：

| 写什么                                           | 在 sharkmd 里试试                                        |
| :----------------------------------------------- | :------------------------------------------------------- |
| [工作周报](./docs/samples/weekly-report.md)      | 勾掉已完成的任务，更新进度表，导出给团队审阅。           |
| [技术方案](./docs/samples/technical-proposal.md) | 在代码块旁边看 Mermaid 流程图，用大纲跳到实施计划。      |
| [论文笔记](./docs/samples/paper.md)              | 输入数学公式，查看 KaTeX 排版，在多个文档标签间切换。    |
| [接口说明](./docs/samples/table-heavy.md)        | 对照字段表改说明，用跨文件搜索找出同一个字段的其他用法。 |

## 每天写起来怎么样？

- **翻旧稿。** 打开工作目录，按 `Ctrl+Shift+F` 搜一句记得的话。结果按文件分组，点一下就能打开对应文档。
- **改长文。** 用大纲跳到某一节，按 `Ctrl+F` 查找替换；用 `Ctrl+D` 选中下一个相同的词，一起修改。
- **安心收尾。** 编辑时自动保存，意外退出后可恢复草稿。已有文件会保留原来的换行方式，支持 UTF-8、带 BOM 的 UTF-16 和 GBK。
- **换个环境。** 白天用浅色，晚上切到深色。写英文时，可在「视图」菜单开启拼写检查。

<details>
<summary><strong>更多快捷键</strong></summary>

| 操作                       | Windows / Linux                           |
| :------------------------- | :---------------------------------------- |
| 新建、打开、保存、关闭标签 | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+W` |
| 加粗、斜体、插入链接       | `Ctrl+B` / `Ctrl+I` / `Ctrl+K`            |
| 一级、二级、三级标题       | `Ctrl+1` / `Ctrl+2` / `Ctrl+3`            |
| 添加光标、退出多光标       | `Alt+单击` / `Esc`                        |

</details>

## 常见问题

**导出 Word 需要先装 Office 吗？**

不需要。sharkmd 在本机生成 `.docx`，接收方可以用 Word、WPS 或 LibreOffice 打开。标题、段落和表格可以继续编辑。公式和 Mermaid 图在 Word 中以源码呈现，图片以文字说明代替。

**能导出 PDF 吗？**

Windows 版可以直接导出多页 PDF。三个平台都支持导出 HTML；在 macOS 和 Linux 上，可以用浏览器打开 HTML，再打印为 PDF。

**文档会上传吗？**

编辑、保存和导出都在本机完成，无需账号。匿名统计默认关闭。开发版首次启动时可选「仅本地使用」，之后可在「帮助 → 隐私设置」里更改选择。

## 喜欢 sharkmd？

如果它帮你省下了一次周五下午的排版时间，欢迎点一下 [仓库右上角的 ⭐ Star](https://github.com/kujirashark/sharkmd)，也可以把它分享给那位每周都要交 Word 的同事。

有一处导出效果不理想？欢迎 [提交 Issue](https://github.com/kujirashark/sharkmd/issues/new)，附上系统版本、脱敏后的几行 Markdown 和你期望的效果。

---

<details>
<summary><strong>开发与贡献</strong> · 环境、运行、测试和项目结构</summary>

### 从源码运行

准备 Node.js ≥ 20.10、pnpm 9（版本见 `package.json`）、Rust 稳定版和 [Tauri 2 平台依赖](https://v2.tauri.app/zh-cn/start/prerequisites/)。Windows 需要 WebView2 和 MSVC 构建工具，macOS 需要 Xcode 命令行工具，Linux 需要 WebKitGTK 4.1 等系统库。

```bash
git clone https://github.com/kujirashark/sharkmd.git
cd sharkmd
pnpm install --frozen-lockfile
pnpm tauri dev
```

### 测试与打包

```bash
pnpm lint
pnpm test
pnpm test:e2e                # Playwright：Windows 默认使用 Edge，其他平台需安装 Chromium
cargo test --manifest-path src-tauri/Cargo.toml
pnpm verify:open-core        # 开源源码边界检查
pnpm tauri build             # 类型检查、前端构建与桌面打包
pnpm verify:open-core:dist   # 构建产物检查
```

编辑器和 Markdown 转换在 [src/editor](./src/editor/)，导出在 [src/export](./src/export/)，桌面文件操作在 [src-tauri/src/commands](./src-tauri/src/commands/)。请从独立分支提交 PR，附上复现步骤和回归测试。

[产品路线图](./docs/product-roadmap-v0.2.md) · [需求与隐私设计](./docs/sharkmd-prd-v1.1.md) · [开源边界](./docs/open-core-isolation.md)

</details>

核心代码采用 [MIT 许可证](./LICENSE)。基础编辑和导出永久免费。`sharkmd` 名称、图标和独立的 Pro 组件不在 MIT 授权范围内。

感谢 [Tauri](https://tauri.app/)、[TipTap](https://tiptap.dev/)、[unified](https://unifiedjs.com/)、[KaTeX](https://katex.org/)、[Mermaid](https://mermaid.js.org/) 和 [Shiki](https://shiki.style/) 等开源项目。
