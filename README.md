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

**继续了解**　[快速上手](#快速上手) · [技术写作](#技术写作) · [管理文档](#管理文档) · [导出格式](#导出格式) · [快捷键](#快捷键速查) · [常见问题](#常见问题) · [开发与贡献](#开源与贡献)

## 快速上手

### 新建一份能反复用的周报

首页点 **新建文件**，保存为 `周报.md`。复制下面这段 Markdown，粘贴到空白文档里：

```markdown
# 本周进展

**结论：** 搜索功能已上线，下一步优化移动端体验。

| 指标     |   上周 |   本周 |
| -------- | -----: | -----: |
| 搜索耗时 | 420 ms | 180 ms |
| 无结果率 |    12% |     7% |

## 下周计划

- [x] 整理用户反馈
- [ ] 补充移动端测试
```

在表格中直接改数字，点复选框更新进度。选中「用户反馈」，按 `Ctrl+K` 给它加一个链接。到下一周，复制这份文件，更新数据和计划就能继续用。

### 边写边排版

键入 Markdown 标记后，格式直接显示在正文里。忘了语法时，选中文字用工具栏也能完成排版。

| 想写什么       | 在编辑器里输入或操作                                        |
| :------------- | :---------------------------------------------------------- |
| 章节标题       | 行首输入 `#`、`##` 或 `###`，再按空格                       |
| 重点和行内代码 | `**加粗**`、`*斜体*`、`~~删除线~~`、`` `documentId` ``      |
| 列表与引用     | 行首输入 `-`、`1.` 或 `>`，再按空格                         |
| 表格           | 选择 **格式 → 插入表格 3×3**，或粘贴 Markdown 表格          |
| 截图           | 在已保存的文档中粘贴图片，图片会保存在同目录的 `assets/` 下 |

## 技术写作

### 把代码和设计思路写在一起

在代码围栏后标明语言，例如 `ts`。sharkmd 使用 Shiki 高亮代码。单击高亮区域即可修改源码，移开光标后继续阅读。

![深色主题下的 TypeScript 代码高亮，截自技术方案样例](./docs/readme/code.png)

代码解释实现，流程图说明数据如何流动。把下面的代码块粘贴到编辑器，就能得到首页截图里的 **Mermaid 流程图**。双击图表可以回到源码，修改节点和连线。

````markdown
```mermaid
flowchart LR
  A[Markdown 写作] --> B[本地编辑器]
  B --> C[DOCX 导出]
  B --> D[PDF 导出]
  C --> E[提交与归档]
  D --> E
```
````

### 在研究笔记里推导公式

行内公式用 `$E=mc^2$`，独立公式用一对 `$$` 包围。KaTeX 会在正文中排版，双击公式可以继续编辑 LaTeX。

![浅色主题下的研究笔记：行内变量、质能关系和独立的分式公式](./docs/readme/formula.png)

<details>
<summary>复制上图中的 Markdown（连同标题一起粘贴）</summary>

```markdown
## 2. 方法

设原始文档包含 $n$ 个结构元素，导出后保留的元素数量为 $k$，则结构保持率可以表示为：

在基础示例中，质能关系写作 $E=mc^2$，用于检查行内公式的导出降级。

$$
R = \frac{k}{n} \times 100\%
$$
```

</details>

**写英文文档时**，在「视图 → 拼写检查」中开启英文检查。可以在正文里查看标记，也可以在侧栏集中浏览拼写建议并替换。

## 管理文档

### 打开一个文件夹，把相关资料放在手边

选择 **打开文件夹**，已有的 Markdown 文件会出现在左侧文件树。可以把项目仓库、课程笔记或周报目录直接作为工作目录，保留原有的文件结构。

| 侧栏     | 适合做什么                                                             |
| :------- | :--------------------------------------------------------------------- |
| **文件** | 打开几份相关文档，在标签页之间对照修改。再次打开同一路径会切回原标签。 |
| **大纲** | 按标题浏览当前文档，快速跳到长文里的某一节。                           |
| **图片** | 查看当前文档 `assets/` 目录里的图片，整理截图和插图。                  |
| **搜索** | 按文件查看匹配结果，支持区分大小写和正则表达式。                       |
| **拼写** | 在开启英文拼写检查后集中处理错词。                                     |

### 在一组文档中修改同一个字段

例如，接口里的 `documentId` 要改名为 `noteId`，你想先看看哪些说明会受影响：

1. 按 `Ctrl+Shift+F` 搜索 `documentId`。结果按文件分组，点一条就能打开对应位置。
2. 在当前文件里按 `Ctrl+F`，展开替换栏，逐一确认或全部替换。按 `Alt+C` 切换大小写匹配，按 `Alt+R` 切换正则表达式。
3. 只改其中几处时，选中一处再按 `Ctrl+D` 追加下一个匹配，输入新名称，按 `Esc` 退出多光标。

### 自动保存与草稿恢复

- **写到一半切换标签**：每个标签分别保存。停止输入约 300 毫秒后开始自动保存，也可以按 `Ctrl+S` 立即保存。状态栏显示保存结果、字数和光标位置。
- **文件被其他程序修改**：收到提示后，可以重新加载磁盘版本，或取消并保留当前编辑。两边都有改动时，建议先备份再合并。
- **意外退出**：如果有未清理的草稿，下次启动时可逐份恢复。恢复后先核对内容，再保存。暂时关闭恢复窗口会保留草稿。
- **维护旧文档**：支持 UTF-8、带 BOM 的 UTF-16 和 GBK，写回时保留原编码及换行方式。

## 导出格式

同一篇文档可以多次导出。发给同事参与修改时选 Word，发给读者浏览时选 HTML，需要固定分页时选 PDF。

| 格式         | 平台                  | 导出效果                                                                                    |
| :----------- | :-------------------- | :------------------------------------------------------------------------------------------ |
| Word `.docx` | Windows、macOS、Linux | 原生 OOXML，保留标题、表格、加粗和代码块。公式与 Mermaid 图按源码输出，图片以文字说明代替。 |
| HTML         | Windows、macOS、Linux | 用浏览器打开，支持代码高亮和数学公式排版。                                                  |
| PDF          | Windows               | 通过 WebView2 在本机生成多页 PDF。其他平台可先导出 HTML，再用浏览器打印为 PDF。             |

### 挑一份样例试试

点击下表中的链接查看原稿，在 GitHub 文件页选择 **Download raw file**，再把下载的 `.md` 拖入 sharkmd。

| 场景             | 在编辑器里试一试                                                                                           |
| :--------------- | :--------------------------------------------------------------------------------------------------------- |
| **写周报**       | 输入 `#` 加空格开始标题，勾选任务，直接编辑[周报里的进度表](./docs/samples/weekly-report.md)。             |
| **写技术方案**   | 用 Shiki 高亮代码，在同一页渲染 [Mermaid 流程图](./docs/samples/technical-proposal.md)，双击图表编辑源码。 |
| **整理研究笔记** | 用 KaTeX 排版[行内与独立公式](./docs/samples/paper.md)，从大纲跳到对应章节。                               |
| **维护项目文档** | 用 `Ctrl+Shift+F` 跨文件搜索[接口字段](./docs/samples/table-heavy.md)，用 `Ctrl+D` 多选同名词一起修改。    |

技术方案引用了相对路径图片。单独下载时，请将 [architecture.svg](./docs/samples/assets/architecture.svg) 放在文档旁的 `assets/` 目录中，也可以直接使用仓库里的整个 [docs/samples](./docs/samples/) 目录。

## 快捷键速查

| 操作                               | Windows / Linux                           |
| :--------------------------------- | :---------------------------------------- |
| 新建、打开、保存、关闭标签         | `Ctrl+N` / `Ctrl+O` / `Ctrl+S` / `Ctrl+W` |
| 选择工作目录                       | `Ctrl+Shift+O`                            |
| 加粗、斜体、插入链接               | `Ctrl+B` / `Ctrl+I` / `Ctrl+K`            |
| 一级、二级、三级标题               | `Ctrl+1` / `Ctrl+2` / `Ctrl+3`            |
| 恢复正文样式                       | `Ctrl+0`                                  |
| 查找替换、跨文件搜索               | `Ctrl+F` / `Ctrl+Shift+F`                 |
| 下一个、上一个查找结果             | `Enter` / `Shift+Enter`                   |
| 选中下个匹配、添加光标、退出多光标 | `Ctrl+D` / `Alt+单击` / `Esc`             |

macOS 上常用的 `Ctrl` 组合键使用 `⌘`，例如 `⌘+S` 保存、`⌘+Shift+F` 跨文件搜索。也可以从 **帮助 → Markdown 快捷键** 查看输入提示。

## 安装说明

- **Windows x64**　[EXE 安装程序](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64-setup.exe)（约 12 MB） · [MSI 安装包](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_x64_en-US.msi)
- **macOS**　[通用 DMG](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_universal.dmg)，适用于 Apple 芯片和 Intel
- **Linux x64**　[AppImage](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.AppImage) · [Debian / Ubuntu 安装包](https://github.com/kujirashark/sharkmd/releases/download/v0.4.3/sharkmd_0.4.3_amd64.deb)

> v0.4.3 安装包尚未签名，系统可能提示。请核对文件来源，所有正式版均在 [GitHub Releases](https://github.com/kujirashark/sharkmd/releases/latest) 发布。

## 常见问题

**已经有一批笔记，需要迁移吗？**

直接打开原来的文件夹即可。文件对话框和窗口拖放支持 `.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`。首次试用时，可以先复制一份含特殊语法的文档，检查编辑和保存后的效果。

**如何把笔记和图片一起交给别人？**

把 `.md` 和它旁边的 `assets/` 文件夹一起打包，保留相对路径。导出 Word 时，当前版本会用文字说明代替图片；需要原图时请一并提供图片文件。

**没有网络也能使用吗？**

本地编辑、保存、代码高亮、公式排版和导出都能离线完成。文档中的网络图片需要访问图片来源，手动检查更新需要访问 GitHub。

**文档会上传吗？**

文档由本机处理，无需账号，文档内容不会随匿名统计发送。匿名统计默认关闭。开发版首次启动时可选「仅本地使用」，之后可在「帮助 → 隐私设置」里更改或重置匿名 ID。

**怎样切换界面和检查更新？**

从「主题」菜单选择浅色或深色，从「语言」菜单切换中文或英文。选择「帮助 → 检查更新…」查看版本信息，再前往发布页下载新版。

## 开源与贡献

核心代码采用 [MIT 许可证](./LICENSE)，基础编辑和导出永久免费。`sharkmd` 名称、图标及独立 Pro 组件不在 MIT 授权范围内。

### 代码从哪里读起？

| 模块                                                     | 实现                                                                     |
| :------------------------------------------------------- | :----------------------------------------------------------------------- |
| [编辑器](./src/editor/)                                  | React、TypeScript 和 TipTap 负责编辑交互，扩展实现多光标、公式与代码块。 |
| [Markdown 转换](./src/editor/bridge/)                    | 通过 unified、remark 和 MDAST 在 Markdown 与 TipTap 文档树之间转换。     |
| [导出](./src/export/)                                    | 从文档树生成 OOXML 和 HTML；Windows PDF 导出由 WebView2 完成。           |
| [保存](./src/autosave/) 与 [恢复](./src/crash-recovery/) | 管理各标签的保存队列、草稿快照及异常退出后的恢复。                       |
| [桌面端](./src-tauri/src/commands/)                      | Tauri 2 与 Rust 处理文件读写、目录监听、编码和桌面集成。                 |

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

欢迎从独立分支提交 PR，附上复现步骤和回归测试。技术背景见[产品路线图](./docs/product-roadmap-v0.2.md)、[需求与隐私设计](./docs/sharkmd-prd-v1.1.md)和[开源边界](./docs/open-core-isolation.md)。

</details>

### 一起改进 sharkmd

- **遇到问题**：请在 [Issues](https://github.com/kujirashark/sharkmd/issues/new) 里写明系统、软件版本、复现步骤和预期结果。导出问题最好附上一小段脱敏后的 Markdown。
- **分享用法**：欢迎告诉我们你在写什么、最终交付哪种格式，以及哪一步最花时间。
- **支持项目**：如果 sharkmd 帮你省下了重新排版的时间，欢迎点一下仓库右上角的 **⭐ Star**，或把它分享给经常写文档的朋友。

<p align="center">
  <a href="https://github.com/kujirashark/sharkmd/releases/latest"><strong>下载最新版</strong></a> ·
  <a href="./CHANGELOG.md">查看更新日志</a> ·
  <a href="https://github.com/kujirashark/sharkmd#readme">回到顶部 ↑</a>
</p>
