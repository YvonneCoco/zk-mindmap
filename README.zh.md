# Zettelkasten Mindmap

【[English](README.md) ｜ 简体中文】

**把卢曼卡片盒笔记展开成思维导图。**

Zettelkasten Mindmap 为 Obsidian 的 [Bases](https://help.obsidian.md/bases) 增加两个视图：Zettelkasten Overview视图以列表形式呈现当前 Base 筛选结果中的所有笔记树，Zettelkasten Mindmap 视图将所有笔记树展开为思维导图形式，帮助你沿着思路浏览笔记分支。你也可以使用 Bases 自带的筛选控制范围。

> 目前仅支持桌面版（未做手机端适配和测试），需要启用 **Bases** 核心插件，并使用 Obsidian 1.10.3 或更高版本。插件已在 Obsidian 1.13.7 中测试；最低版本 1.10.3 根据 API 和依赖检查确定，尚未在该版本直接实测。

## 插件界面

**全树视图**

![示例库的全树导图](images/Mindmap-FullTree.png)

**聚焦模式**

![聚焦导图与笔记预览](images/Mindmap-Focus.png)

**总览**

![卡片盒树总览](images/Overview.png)

## 什么是卢曼卡片盒笔记？

尼克拉斯·卢曼（Niklas Luhmann，1927-1998），是德国当代重要的社会学家。他29岁确立了自己在“社会系统论”上的研究志向，34年间出版了50多部著作，成为社会系统论的推动者和创新者。卢曼任教的比勒费尔德大学成立了卢曼卡片档案馆，展示了卢曼的卡片盒系统。

相比于其他知识管理方法（PKM），卢曼卡片盒更像是思维的生长，适合厘清思考方向、深入研究某一个领域或话题。每一个卡片的标题倾向于选择一句话（一个观点），而不是一个关键词，再往下延伸。采用卢曼卡片盒保留的不仅仅是结论，还有思考如何一步步展开的过程。未来回看时，你可以沿着这些线索与过去的自己对话，让之前的想法继续生长。

常见卢曼卡片盒的编码方式分为三种风格：

- 100% 卢曼 ID: 比如 21/3a1p5c4aA11 , 12.5.1. (参考[Niklas Luhmann-Archiv](https://niklas-luhmann-archiv.de/bestand/zettelkasten/inhaltsuebersicht#ZK_1_editor_I_1))
- Folgezettel: 比如 13.8c1c1b3. (参考[How to Use Folgezettel in Your Zettelkasten](https://writing.bobdoto.computer/how-to-use-folgezettel-in-your-zettelkasten-everything-you-need-to-know-to-get-started/))
- Antinet: 比如 3306/2A/12. (参考[Introducing the Antinet Zettelkasten](https://zettelkasten.de/posts/introduction-antinet-zettelkasten/))

不同风格间的编码逻辑基本一致：

- 每一条编码需与前一条编码有关联，要么是并列要么是延续
- 卡片编号：可以以例如00a00a这样的方式无限制命名下去，找到关系最近的节点，往后（平级）或者增加子节点

![卡片盒编号方式示例](images/ZettelkastenCode.png)

为了保证插件的最大化适用性，本插件没有规定卢曼编码风格，可以自定义配置一个或多个分隔符。第一个分隔符前面的部分即为树根代码，之后所有的分隔符及数字/字母交替均可展开下一节点。具体见[Zettelkasten Mindmap 导图](#zettelkasten-mindmap-导图)。

## 能做什么

Zettelkasten Mindmap 主要目标是为卢曼笔记创建一个更好的可视化视图。

- **浏览导图（Zettelkasten Mindmap）**：以思维导图形式展开ZK笔记、搜索笔记并聚焦周围层级、直接打开预览卡片。
- **概览笔记树（Zettelkasten Overview）**：在表格中概览全部树根、每棵树的笔记数量、创建日期和选定的 Base 属性。
- **发现缺失或重复编号**：缺失笔记显示为占位节点；等价编号的文件共用分支并显示冲突警示。
- **沿用自己的编码方式**：可以自行配置对应字段的属性名和编码的分隔符；插件不会修改笔记编号或Base筛选。

## 开始使用

### 1. 安装

上架Obsidian社区目录后可以在 **设置 → 第三方插件 → 浏览** 中安装；也可以[手动安装](#手动安装)到`.obsidian/plugins/zk-mindmap/`中。

### 2. 试用示例

1. 启用 **Bases** 核心插件和 **Zettelkasten Mindmap**。
2. 将[英文示例](examples/Zettelkasten-Mindmap-Example/README.md)复制到测试仓库。
3. 按[推荐设置](examples/Zettelkasten-Mindmap-Example/SETTINGS.md)配置，其中分隔符设为 `/,.`。
4. 打开 **Zettelkasten Mindmap Example.base**，在 Base 的视图菜单中切换 **Zettelkasten Mindmap** 和 **Zettelkasten Overview**。

示例包含九篇参与展示的笔记，以及重复编号、缺失祖先和两篇被筛选排除的笔记。示例不包含插件的 `data.json`。

### 3. 使用自己的笔记

为了使用该插件，笔记需要至少有卢曼编码的属性。默认属性名如下（可以在设置中自行设置对应的属性）：

```yaml
---
zettelkasten: "G250/1a"
zettelkastenTitle: 一条笔记的标题
dateCreated: 202401021230
---
```

导图只要求 `zettelkasten`：编号须是非空的**文本**。如果编号看起来像数字，请加引号，确保它被读取为文本。标题缺失时使用文件名，日期可以不填。

创建一个 Base，筛选出需要展示的笔记，然后从视图菜单添加 **Zettelkasten Mindmap** 或 **Zettelkasten Overview**。如果在插件设置中更改编号属性名，也要把 Base 筛选改成相同的属性名。也可以去除所有筛选。

## Zettelkasten Mindmap 导图

导图根据编号展示父子关系。例如使用默认分隔符 `/` 时，`G250/1a` 位于 `G250/1` 下，后者位于树根 `G250` 下。树根默认为第一个分隔符前面的部分。缺失的祖先用括号表示，不会创建对应文件。

分隔符可以配置。例如填入`/,.`时，同时启用 `/` 和 `.`，可以混用编码如`G250/1`，`G250/1a`，`G250/1.2`等。这时`G250/1` 与 `G250.1` 表示同一编号；导图会提示冲突并列出两个文件。

- **展开全树**：点击 **Full** 按钮，向前层数显示为`MAX`并不可调整（即展开到根节点），**↓** 可控制初始展开深度。
- **聚焦笔记**：点击 **搜索** 按钮，按编号、标题或文件名搜索，选择结果或按回车。调整 **↑** 和 **↓** 滑块确定展开层级，然后单击/双击 **刷新** 应用选择。焦点模式下，**↑** 控制向前的祖先层数，**↓** 控制向后的后代层数。
- **打开笔记**：单击真实节点打开卡片预览，再次单击关闭；双击打开笔记。
- **刷新**：单击应用选择并更新导图，保留画布和其他分支的折叠状态，同时展开通往焦点笔记的路径；双击则完整重建导图。
- **边编辑边浏览**：保存与导图相关的笔记修改后会自动更新；无关编辑不会触发导图更新。

## Zettelkasten Overview 概览

概览为每棵树的根笔记显示一行；根笔记不存在时显示占位行。

| 列 | 含义 |
| --- | --- |
| **Tree** | 树根笔记或占位节点 |
| **ID** | 树根编号 |
| **#** | 树内笔记数量 |
| **Date** | 树内最早的有效创建日期 |

选择列标题可排序。通过 Base 的 **Properties** 菜单可以加入其他根笔记属性；附加列可调整顺序和宽度。同一个根编号对应多个文件时，每个根文件各占一行，共用整棵树的笔记数和最早日期。

## 设置

在 **设置 → 第三方插件 → Zettelkasten Mindmap** 中，可以修改编号、标题和日期的属性名，等价分隔符、日期格式、默认展开层数、工具栏位置、节点标签、悬浮提示、预览链接和颜色。

默认日期属性为 `dateCreated`，格式为 `YYYYMMDDHHmm`；缺失或无效日期不会参与统计。设置按仓库保存。

## 安装与更新

### 手动安装

GitHub Release 发布后：

1. 从**同一个 Release** 下载 `main.js`、`manifest.json` 和 `styles.css`。GitHub 自动生成的源码压缩包不是安装包。
2. 将三个文件放入 `<仓库>/.obsidian/plugins/zk-mindmap/`。
3. 重载 Obsidian，然后在 **设置 → 第三方插件** 中启用插件。

手动更新时，用同一个新 Release 的三个文件替换旧文件；保留保存插件设置的 `data.json`。

### 从源码构建

使用兼容的 Node.js LTS 版本，运行：

```bash
npm ci
npm run build
```

将生成的 `main.js` 与 `manifest.json`、`styles.css` 一起复制到上述插件目录。开发检查使用 `npm test` 和 `npm run lint`。

## 隐私与限制

- 视图只包含当前 Base 返回的文件；被筛选掉的祖先可能显示为虚拟占位节点。
- 空白或非文本的编号属性会被排除。本插件是 Bases 视图，不是独立的全库浏览器。
- 插件读取 Base 结果、元数据，以及用于预览的选中笔记；只写入自身设置。
- 插件不发起网络请求，不包含分析或遥测；目前不支持移动端。

## 鸣谢

感谢以下项目和创作者，让这个插件的开发成为可能：

- [Niklas Luhmann-Archiv](https://niklas-luhmann-archiv.de/)：感谢档案馆整理和公开卢曼的卡片盒，为理解卡片盒笔记及其编号方式提供了珍贵资料。
- [obsidian-zettelkasten-navigation](https://github.com/PKM-er/obsidian-zettelkasten-navigation)：感谢 @terrychenzw 给予我使用树状图展示卢曼笔记的灵感。
- [Obsidian Bases](https://help.obsidian.md/bases)：作为插件的底层基础，提供笔记数据、筛选和自定义视图能力。
- [Markmap](https://markmap.js.org/)：感谢 Markmap 项目提供思维导图渲染工具，插件使用它来绘制交互式导图。

## 许可证

项目采用 [GPL-3.0-only](LICENSE)。第三方许可详见[第三方声明](THIRD_PARTY_NOTICES.md)和[打包依赖许可证](BUNDLED_LICENSES.md)。

## 延伸阅读：其他关于卢曼卡片盒的介绍

- Schmidt, Johannes F. K. (2018). [Niklas Luhmann’s Card Index: The Fabrication of Serendipity](https://doi.org/10.6092/issn.1971-8853/8350). *Sociologica*, 12(1), 53–60.
- 卢曼卡片盒系列：[上篇｜大师的“秘密武器”](https://zhuanlan.zhihu.com/p/258561003)、[中篇｜编码，让卡片生长](https://zhuanlan.zhihu.com/p/258563619)、[下篇｜有效输出，利用知识之网](https://zhuanlan.zhihu.com/p/258565484)。
- [卢曼笔记法（卡片盒笔记法，Zettelkasten）真正正确的实践是怎样的？](https://www.zhihu.com/question/579920567/answer/2857182253)（知乎回答）
- [对卢曼笔记编码中记录笔记发展轨迹的理解](https://forum-zh.obsidian.md/t/topic/20515/18?u=terry_c)（Obsidian 中文论坛）
- [大纲语境笔记法 | 笔记系统？方法论？](https://functoreality.github.io/blog-pkm/contents/%E5%A4%A7%E7%BA%B2%E8%AF%AD%E5%A2%83%E7%AC%94%E8%AE%B0%E6%B3%95/)
- [Zettelkasten 方法：如何为知识管理做最有效的笔记](https://pkmer.cn/Pkmer-Docs/02-%E7%9F%A5%E8%AF%86%E7%AE%A1%E7%90%86%E5%9F%BA%E7%A1%80/zettelkasten/zettelkasten-%E6%96%B9%E6%B3%95-%E5%A6%82%E4%BD%95%E4%B8%BA%E7%9F%A5%E8%AF%86%E7%AE%A1%E7%90%86%E5%81%9A%E6%9C%80%E6%9C%89%E6%95%88%E7%9A%84%E7%AC%94%E8%AE%B0/)（PKMer）

## Thank You

如果你喜欢 Zettelkasten Mindmap，可以给我赞助杯[咖啡](https://ko-fi.com/yvonnecoco)来给我一点持续开发的鼓励。

<a href="https://ko-fi.com/yvonnecoco"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/kofi_symbol.png" alt="通过 Ko-fi 支持我" width="48"></a>


