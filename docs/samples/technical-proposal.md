# 文档交付平台技术方案

## 1. 项目目标

建设一个本地优先的文档交付流程，让作者可以使用 Markdown 完成写作，再导出为可提交的 Word 和 PDF 文件。

## 2. 方案概览

```mermaid
flowchart LR
  A[Markdown 写作] --> B[本地编辑器]
  B --> C[DOCX 导出]
  B --> D[PDF 导出]
  C --> E[提交与归档]
  D --> E
```

系统采用三层结构：编辑层负责文档内容，转换层负责 Markdown 与编辑器状态之间的往返，交付层负责生成 DOCX、PDF 和 HTML。

| 模块   | 职责                         | 验收结果                     |
| ------ | ---------------------------- | ---------------------------- |
| 编辑层 | 所见即所得编辑、表格和代码块 | 内容可持续编辑               |
| 转换层 | 解析 Markdown 并保持结构     | 标题、列表和表格不丢失       |
| 交付层 | 生成 Word、PDF、HTML         | 文件可以在常用办公软件中打开 |

## 3. 示例代码

```ts
export function createDeliveryPackage(markdown: string) {
  return {
    source: markdown,
    formats: ['docx', 'pdf', 'html'],
  };
}
```

![架构示意图](assets/architecture.svg)

## 4. 实施计划

1. 完成编辑和导出回归测试。
2. 在 Word、WPS 和 LibreOffice 中检查样例。
3. 根据失败项修复分页、字体和图片路径。
