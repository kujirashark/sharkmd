# 用同一份原稿试写和导出

[返回首页](../../README.md) · [使用指南](../guide.md)

以下三份 `.docx` 都通过 sharkmd v0.4.4 的「文件 → 导出为 Word」生成，已用 Microsoft Word 16 和 WPS 12 打开核对。可以直接下载成稿，或从原稿页面选择 **Download raw file** 下载 `.md`，在本机试着修改再导出。

| Markdown 原稿                       | 下载 Word                                                                                                 | 可以试试                                                   |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [读书会周报](./book-club.md)        | [成稿](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/book-club.docx)          | 在 Word 里改一格报名人数，检查表格、标题和加粗。           |
| [工作周报](./weekly-report.md)      | [成稿](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/weekly-report.docx)      | 对照任务勾选状态、进度表和文末引用。任务用复选框字符表示。 |
| [技术方案](./technical-proposal.md) | [成稿](https://raw.githubusercontent.com/kujirashark/sharkmd/master/docs/samples/technical-proposal.docx) | 对照有序列表、代码缩进和六行 Mermaid 源码。                |

技术方案中的图片需要和原稿一起下载：把 [architecture.svg](./assets/architecture.svg) 放在原稿旁的 `assets` 目录。v0.4.4 导出的 Word 中，图片以文字说明代替，公式和 Mermaid 图保留源码。

另有两份 Markdown 练习：[研究笔记](./paper.md) 包含行内公式和独立公式，[接口字段说明](./table-heavy.md) 可以用来练习表格编辑、查找和多光标改名。样例均为虚构内容。

## 开发版样例：两次测量的均方根

[Markdown 原稿](./math-notes.md) · [下载 Word 成稿](./math-notes.docx) · [公式支持范围](../guide.md#开发版在-word-里编辑公式)

这份单页笔记由 Windows 开发版导出，包含行内公式、表格中的公式和四条独立公式。在 Microsoft Word 16 和 WPS 12 中分别把第一条公式的读数从 `3` 改成 `5` 并保存后，两份副本都保留了 12 条原生公式。正式版 v0.4.4 尚未支持这种导出方式。
