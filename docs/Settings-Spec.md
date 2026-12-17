---
updated: 2026-09-22
---
# 设置规范：Zettelkasten Mindmap

当前实现以 [settings.ts](../src/settings.ts) 为准。设置通过 `loadData()`／`saveData()` 持久化；加载时统一校验无效值。保存后通知已打开视图；导图可用 **Refresh** 立即应用，Overview 在后续数据或可见性更新时应用。

| 设置字段 | 默认值 | 规则 |
| --- | --- | --- |
| `zkIdField` | `zettelkasten` | 非空字段名；空值回退默认。 |
| `zkTitleField` | `zettelkastenTitle` | 标题为空或缺失时回退文件名。 |
| `delimiters` | `/` | 逗号分隔的等价分隔符；首个用作规范化输出。 |
| `dateCreatedField` | `dateCreated` | Overview 按树取最早有效日期。 |
| `dateFormat` | `YYYYMMDDHHmm` | 支持年、月、日、时、分及可选秒；非法格式回退默认。 |
| `nodeDisplayFields` | `['zkId']` | 从 ID、标题、文件名中选 1–3 项，至少一项。 |
| `defaultExpandFrom` | `999` | 聚焦时默认向上层数；仅允许 0–999 整数，999 为 MAX。 |
| `defaultLayer` | `3` | 全树或聚焦时默认向下层数；同样仅允许 0–999。 |
| `tooltipFields` | `['zkTitle']` | ID、标题、文件名可多选，允许全关真实节点 Tooltip。 |
| `showInnerLinks` | `true` | 显示卡片同树出链。 |
| `showOuterLinks` | `true` | 显示卡片跨树出链。 |
| `toolbarPosition` | `auto` | 自动：宽窗顶部横排、窄窗左下竖排；也可固定上／下横排、左下／右下竖排。 |
| `colorRoot` | `var(--interactive-accent)` | 根节点文字和连线。 |
| `colorVirtual` | `var(--text-faint)` | 虚拟节点文字和连线。 |
| `colorError` | `var(--text-error)` | 重复编号节点文字和连线。 |
| `colorNormal` | `var(--text-normal)` | 普通节点文字和连线。 |
| `colorSelected` | `var(--interactive-accent)` | 已聚焦节点文字和连线。 |

## 显示与交互

- 标签选一项时显示该字段；两项同一行，三项为首行 `ID　文件名`、次行标题。虚拟节点始终为 `(ID)`。重复编号节点用共享组显示文件行，文件行仍有独立身份。
- 真实节点 Tooltip 全关时不显示；虚拟节点固定提示尚未创建。颜色优先级：聚焦 > 重复编号错误 > 虚拟 > 根 > 普通。
- 卡片链接按根编号分同树／跨树，按文件路径排除自身；同 ID 的另一个文件保留。两个开关全关时不生成空链接区。
- 卡片标题栏首行显示 `ZK ID　文件名`，第二行显示配置标题（缺失时回退文件名），与三字段节点标签一致。
- 颜色选择器会把主题变量解析为当前主题下的实际颜色供预览；未修改时保存值仍是主题变量，主动选择颜色后保存为色值。
- 刷新控件使用打包的 Lucide `refresh-cw` SVG。自动工具栏在约 680px 或控件所需宽度以下切换到左下竖排；手动选项不受自动阈值影响。
- 搜索选择和滑块拖动只修改待应用状态；按 **Refresh** 一次应用。**Full tree** 立即清除焦点。编辑其他笔记正文不会因为 Bases 频繁通知而重建内容未变化的导图。
- 工具栏滑块值不回写默认层数设置；重载后恢复持久化默认值。设置页不提供导入／导出或恢复默认按钮。

日期接受值、编码等价及排序的细则见 [ZK 编码规范](./ZK-Coding-Rules.md)。

