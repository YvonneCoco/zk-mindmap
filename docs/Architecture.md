---
updated: 2026-10-05
---
# Architecture：Zettelkasten Mindmap

本文件描述当前代码结构；产品规则以 [PRD](./PRD.md) 和 [ZK 编码规范](./ZK-Coding-Rules.md) 为准。

## 数据流

```text
Bases 当前筛选结果 → collectZkEntries → buildTreeIndex
                                     ├→ Overview 聚合／排序／表格
                                     └→ Focus 裁切 → Markmap SVG → 点击／卡片
```

两个视图只使用 Bases 给出的文件。`collectZkEntries` 按路径去重，读取 metadata cache 中的配置字段；不扫描整个 vault。文件身份用 `file:<path>`，规范化编号用于树关系与重复编号显示组。重复编号的文件各自参与计数、搜索和打开，导图只画一份共享分支。

## 模块边界

| 模块 | 职责 |
| --- | --- |
| `src/main.ts` | 插件加载、设置存取、两个 Bases 视图注册。 |
| `src/ui/managedBasesView.ts` | 数据更新、可见性、设置通知及资源生命周期。 |
| `src/tree/entries.ts`、`treeIndex.ts`、`renderTree.ts` | 配置字段读取、树索引、虚拟祖先、Focus 范围。 |
| `src/zkParser.ts` | 编码 token、规范化、父级、同树、独立的根自然排序与树内编号排序。 |
| `src/overview/` | Overview 表格、树级聚合、严格日期解析和类型排序。 |
| `src/zkMindMapView.ts` | 导图视图协调；不直接实现工具栏和 SVG 事件。 |
| `src/mindmap/toolbar.ts` | 搜索、A/B 滑块、Full tree、Refresh 及待应用 UI 状态。 |
| `src/mindmap/renderer.ts` | Markmap 创建／销毁、fit、Tooltip、节点点击目标。 |
| `src/ui/mindmapState.ts` | pending 与 applied 焦点／展开范围。 |
| `src/ui/cardPreview.ts` | 正文渲染、同树／跨树链接及异步过期保护。 |
| `src/settings.ts` | 默认值、加载归一化、输入校验和设置页。 |

## 刷新与资源

Bases 可能在编辑正文时频繁调用 `onDataUpdated()`。导图先读取当前结果并计算树相关签名；签名不变时不改画布。树数据变化时复用现有 SVG 与 Markmap 实例，按稳定显示节点身份合并数据，只更新新增、删除或内容变化的节点与连线，并保留手动折叠、缩放和平移状态。单击 **Refresh** 增量应用待处理的搜索和层数状态，展开通往焦点的路径并保留其他分支的折叠状态；双击 **Refresh** 才完整重建。目标大库表现由 T32 实测。

视图隐藏期间合并更新，重新可见时使用最新数据。`Component.register*`、`ResizeObserver.disconnect()` 和卡片有效性检查负责关闭／卸载时的资源清理。

## Overview 与筛选

Overview 固定显示 `Tree`、`ID`、`#`、`Date` 四列，完整含义分别为树、ZK 编号、真实笔记数和树内最早创建日期。附加列来自 Bases **Properties**，按其顺序同步，也可在当前视图内临时拖动和调宽。表格宽度按各列实际宽度求和，窄窗时水平滚动，不压缩为可视宽度。固定列不加入 Properties。

公开 Bases API 没有供插件设置当前 Base 筛选的运行时入口；首次使用提供[统一英文示例 Base](<../examples/Zettelkasten-Mindmap-Example/Zettelkasten Mindmap Example.base>)，筛选 Markdown 和非空默认 ZK ID 字段。用户自定义字段时自行修改示例筛选，插件不覆盖后续筛选。

## 打包与限制

`markmap-lib` 和 `markmap-view` 通过 esbuild 打入根目录 `main.js`；`obsidian` 为宿主提供的外部模块。项目自有代码使用 GPL-3.0-only，Markmap 的 MIT 与 Lucide 的 ISC 声明保留在源码说明和构建产物中。发布安装资产为 `main.js`、`manifest.json`、`styles.css`。自动化使用真实 Markdown → Markmap 转换，但宿主、DOM 与绘图是替身；最低版本兼容性由 T29 实测，目标大库性能由可选 T32 跟踪。

