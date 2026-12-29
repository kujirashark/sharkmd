# Changelog

所有 sharkmd 的版本变更记录。格式遵循 [Keep a Changelog](https://keepachangelog.com/)。

## [0.4.3] - 2026-12-29

### 新增

- **外部打开文件**：支持系统文件关联、命令行、窗口拖放和对话框多选。支持 `.md`、`.markdown`、`.mdown`、`.mkd`、`.mdx`，再次打开相同路径时切回原标签。
- **首页与编辑区**：启用新的鲨鱼鳍标志和海岸主题首页，提供新建文件、打开文件、打开文件夹三个入口。菜单、工具栏和弹窗适配浅色与深色主题。

### 改进

- **文档保存**：按标签串行保存，关闭前检查未完成的写入；新建文件避免覆盖同名文档，恢复草稿时保留磁盘原件。保存时保留 UTF-8 BOM、带 BOM 的 UTF-16、GBK 和 CRLF 等格式。
- **编辑和搜索**：改进 Markdown 输入、粘贴和查找替换，修复空表格单元格、嵌套格式、代码块和公式的读写问题。优化跨文件搜索的结果上限和字符高亮。

### 修复

- **导出内容**：保留 HTML 和 PDF 中的任务勾选状态、表头及有序列表起始编号。
- **PDF 导出只出一页**：导出 iframe 原为 `position:fixed; height:100%` 仅覆盖一个视口，WebView2 `PrintToPdf` 只捕获可视内容。改为正常文档流注入并按内容实际 `scrollHeight` 撑开，完整文档自然分页。
- **PDF 文字发灰不可读**：按当前主题传 `github-dark` 时，WebView2 默认不打印背景色，深底浅字变成白底灰字。PDF 导出现强制使用印刷友好的 `github-light` 主题（PDF 属交付/打印场景，浅色印刷稿语义更正确）；DOCX / HTML 导出行为不变。

## [0.4.2] - 2026-11-08

**「纸感精致」UI 升级版**。视觉方向调整为大众亲和 + 高端克制：浅色优先、暖纸底、低饱和单主色。

### 改进

- **浅色主题为默认**：暖白纸感画布（`#F7F7F5`），白色内容面板，明度分层；深色主题保留为偏好项
- **主色换为深靛蓝**（`#4F46E5`）：低饱和、稳重，替换原电光蓝 + 数据青双高饱和配色
- **行内代码回归中性**：去掉青色「终端感」，改为主文字色 + 暖灰内嵌底
- **深色主题石墨暖灰化**（`#17181C` 底 + 柔化靛蓝 `#818CF8`），与浅色同源不同温
- **圆角与边界柔化**：控件 6px / 输入 10px / 浮层 14px，描边改暖灰细线
- **焦点光晕降噪**：发光改为低透明度柔焦环，去除 glow 刺激感

## [0.4.1] - 2026-11-08

**「深空科技」UI 升级版**。全新双主题视觉设计语言，只改样式不动功能。

### 改进

- **三层平面设计**：背景 / 面板 / 浮层三级表面，明度分层替代阴影（深空 `#0D1117` 底座）
- **电光蓝主色 + 数据青强调**：激活标签、焦点光晕、选中态统一 accent；行内代码、脏标记用青色
- **JetBrains Mono 等宽字体**：快捷键、路径、状态栏、代码块统一等宽数据字体
- **微动效**：菜单下拉 / 对话框淡入上浮（120–200ms ease-out）、主题切换平滑过渡、控件 hover 圆角化
- **细节**：状态栏保存状态绿点、任务列表绿色勾选、代码块 / Mermaid 块描边圆角、全局焦点环
- **工程修复**：`.gitignore` 的 `pro/` 规则锚定根目录，修复 `src/pro/` 被误忽略的问题

### 下载

- Windows: `.msi` / `.exe`

---

## [0.4.0] - 2026-XX-XX

拼写检查 + 自动更新检查。sharkmd 现在支持英文拼写错误实时下划线 + 错误侧栏一键替换，并能在应用内一键检查最新版本。

### 新增功能

- **拼写检查（英文）** —— nspell + dictionary-en 引擎，错词红色波浪下划线 + 侧栏错误列表 + 一键替换建议。`View → Spell Check` 切换。默认关闭（用户开启后才会扫描）。
- **自动更新检查** —— `Help → Check for Updates...` 调用 GitHub Releases API，显示最新版本号 + release notes + 发布时间；点击"Open Release Page"跳转到 GitHub release 页手动下载。**未集成 in-app 自动更新**（v0.4 不签 TAURI 签名密钥）。

### 改进

- 中文支持规划（v0.4 留 placeholder，v0.5 接真实 zh-CN hunspell 包）
- Settings schema 增 spellcheck 字段，老 settings.json 通过 `#[serde(default)]` 自动用默认值

### 下载

- Windows: `.msi` / `.exe`
- macOS: `.dmg` (universal)
- Linux: `.AppImage` / `.deb`

---

## [0.3.0] - 2026-XX-XX

首个**多平台公开发行版**。sharkmd 现在可在 Windows / macOS / Linux 三平台下载安装。

### 新增功能

- **跨文件搜索** —— 工作目录内所有 .md 文件全局搜索；正则 / 大小写切换；结果按文件分组；点击跳转到对应文件 + 行号 + 列。快捷键 `Ctrl+Shift+F` (macOS `Cmd+Shift+F`)。
- **英文 UI + i18n 框架** —— 全 UI 字符串可翻译；菜单新增「语言」切换（zh-CN / en-US）；设置持久化。底层 react-i18next。
- **真多光标** —— `Ctrl+D` 累积多光标（VS Code 风格）；`Alt+Click` 插入第二光标；`Escape` 折叠回单光标。
- **列选择矩形** —— `Alt+拖拽` 选矩形选区，蓝色高亮；输入多 range 同步。

### 跨平台

- **macOS** —— 首个 macOS 版本，universal binary (Apple Silicon + Intel)。
- **Linux** —— AppImage + deb；要求 webkit2gtk-4.1 系统库。
- **CI** —— GitHub Actions 三平台矩阵 + cargo test 跨平台运行。
- **图标** —— 完整三平台图标集（.icns / .ico / 多尺寸 .png）。

### 改进

- 编辑器稳定性 3 个回归修复：Enter 换行 / 插入表格保留前文 / 图片粘贴落盘
- 文档导出三格式：HTML / PDF (WebView2 原生 PrintToPdf) / Word (真 OOXML .docx)
- 自动保存 + 原子写 + 外部修改检测 + 崩溃恢复
- 任务列表 / KaTeX / Mermaid / Shiki 等 v0.2 能力全部保留

### 下载

- Windows: `.msi` / `.exe`
- macOS: `.dmg` (universal)
- Linux: `.AppImage` / `.deb`

### 已知问题

- macOS / Windows / Linux 安装包**未签名**：首次启动 macOS 需右键"打开"绕过 Gatekeeper，Windows SmartScreen 警告需"更多信息 → 仍要运行"。v1.0 才做代码签名。
- Linux 仅在 Ubuntu 22.04 测试过，其他发行版可能需要额外配置。

---

## [0.2.x] - 2026-09 (内测)

Windows 内测版本。完整 Markdown 编辑体验：所见即所得、任务列表、KaTeX / Mermaid / Shiki、文档导出三格式、查找替换（含正则 / 大小写 / 多光标占位）、多标签、文件树、自动保存、外部修改检测、崩溃恢复。

---

## [0.1.0] - 2026-XX-XX

MVP 初版。
