import { App, PluginSettingTab, Setting } from 'obsidian';
import ZkMindMapPlugin from './main';
import { isSupportedDateFormat } from './overview/configuredDate';
import { parseDelimiters } from './zkParser';

// ── 设置项类型定义 ────────────────────────────────────────────

export type NodeDisplayField = 'zkId' | 'zkTitle' | 'fileName';
export type TooltipField = 'zkId' | 'zkTitle' | 'fileName';
export type ToolbarPosition = 'auto' | 'top' | 'bottom' | 'left-bottom' | 'right-bottom';

export interface ZkMindMapSettings {
  zkIdField: string;
  zkTitleField: string;
  delimiters: string;
  dateCreatedField: string;
  dateFormat: string;

  // 节点显示内容（至少 1 项）
  nodeDisplayFields: NodeDisplayField[];

  // 顶部滑块默认值
  defaultExpandFrom: number;   // 向前展开层数（选中节点时默认向前展开多少层，999 = MAX）
  defaultLayer: number; // 向后展开层数（选中节点时默认向后展开多少层，999 = MAX）

  // 鼠标悬浮显示内容
  tooltipFields: TooltipField[];

  // 卡片底部链接区
  showInnerLinks: boolean;     // 显示同树链接
  showOuterLinks: boolean;     // 显示跨树链接
  toolbarPosition: ToolbarPosition;

  // 节点颜色
  colorRoot: string;           // 树根节点
  colorVirtual: string;        // 虚拟占位节点
  colorError: string;          // 重复 ZK ID 节点
  colorNormal: string;         // 普通笔记节点
  colorSelected: string;       // 选中节点 / 高亮按钮颜色
}

export const DEFAULT_SETTINGS: ZkMindMapSettings = {
  zkIdField: 'zettelkasten',
  zkTitleField: 'zettelkastenTitle',
  delimiters: '/',
  dateCreatedField: 'dateCreated',
  dateFormat: 'YYYYMMDDHHmm',
  nodeDisplayFields: ['zkId'],
  defaultExpandFrom: 999,
  defaultLayer: 3,
  tooltipFields: ['zkTitle'],
  showInnerLinks: true,
  showOuterLinks: true,
  toolbarPosition: 'auto',
  colorRoot: 'var(--interactive-accent)',
  colorVirtual: 'var(--text-faint)',
  colorError: 'var(--text-error)',
  colorNormal: 'var(--text-normal)',
  colorSelected: 'var(--interactive-accent)',
};

const NODE_FIELDS: readonly NodeDisplayField[] = ['zkId', 'zkTitle', 'fileName'];
const TOOLTIP_FIELDS: readonly TooltipField[] = ['zkId', 'zkTitle', 'fileName'];
const TOOLBAR_POSITIONS: readonly ToolbarPosition[] = ['auto', 'top', 'bottom', 'left-bottom', 'right-bottom'];

export function colorToHex(value: string): string | null {
  if (/^#[\da-f]{6}$/i.test(value)) return value.toLowerCase();
  const rgb = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(value);
  return rgb ? `#${rgb.slice(1, 4).map(channel => Number(channel).toString(16).padStart(2, '0')).join('')}` : null;
}

function pickerColor(value: string, container: HTMLElement): string {
	const direct = colorToHex(value);
	if (direct) return direct;
  const probe = container.createSpan();
  probe.style.color = value;
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return colorToHex(resolved) ?? '#7c3aed';
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function nonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function integerLayer(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 999 ? value : fallback;
}

export function parseLayerInput(value: string): number | null {
  if (!/^(?:0|[1-9]\d{0,2})$/.test(value.trim())) return null;
  const parsed = Number(value);
  return parsed <= 999 ? parsed : null;
}

function selectedFields<T extends string>(value: unknown, supported: readonly T[], fallback: readonly T[], allowEmpty: boolean): T[] {
  if (!Array.isArray(value)) return [...fallback];
  const result = [...new Set(value.filter((field): field is T => typeof field === 'string' && supported.includes(field as T)))];
  return result.length || allowEmpty ? result : [...fallback];
}

export function normalizeSettings(value: unknown): ZkMindMapSettings {
  const source = record(value);
  const delimiters = typeof source.delimiters === 'string' ? parseDelimiters(source.delimiters).join(',') : DEFAULT_SETTINGS.delimiters;
  const dateFormat = isSupportedDateFormat(source.dateFormat) ? source.dateFormat : DEFAULT_SETTINGS.dateFormat;
  const color = (key: keyof Pick<ZkMindMapSettings, 'colorRoot' | 'colorVirtual' | 'colorError' | 'colorNormal' | 'colorSelected'>) =>
    nonEmptyString(source[key], DEFAULT_SETTINGS[key]);
  return {
    zkIdField: nonEmptyString(source.zkIdField, DEFAULT_SETTINGS.zkIdField),
    zkTitleField: nonEmptyString(source.zkTitleField, DEFAULT_SETTINGS.zkTitleField),
    delimiters,
    dateCreatedField: nonEmptyString(source.dateCreatedField, DEFAULT_SETTINGS.dateCreatedField),
    dateFormat,
    nodeDisplayFields: selectedFields(source.nodeDisplayFields, NODE_FIELDS, DEFAULT_SETTINGS.nodeDisplayFields, false),
    defaultExpandFrom: integerLayer(source.defaultExpandFrom, DEFAULT_SETTINGS.defaultExpandFrom),
    defaultLayer: integerLayer(source.defaultLayer, DEFAULT_SETTINGS.defaultLayer),
    tooltipFields: selectedFields(source.tooltipFields, TOOLTIP_FIELDS, DEFAULT_SETTINGS.tooltipFields, true),
    showInnerLinks: typeof source.showInnerLinks === 'boolean' ? source.showInnerLinks : DEFAULT_SETTINGS.showInnerLinks,
    showOuterLinks: typeof source.showOuterLinks === 'boolean' ? source.showOuterLinks : DEFAULT_SETTINGS.showOuterLinks,
    toolbarPosition: TOOLBAR_POSITIONS.includes(source.toolbarPosition as ToolbarPosition)
      ? source.toolbarPosition as ToolbarPosition : DEFAULT_SETTINGS.toolbarPosition,
    colorRoot: color('colorRoot'), colorVirtual: color('colorVirtual'), colorError: color('colorError'),
    colorNormal: color('colorNormal'), colorSelected: color('colorSelected'),
  };
}

// ── 设置页渲染 ────────────────────────────────────────────────

export class ZkMindMapSettingTab extends PluginSettingTab {
  plugin: ZkMindMapPlugin;

  constructor(app: App, plugin: ZkMindMapPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl).setName('Zettelkasten fields').setHeading();
    new Setting(containerEl)
      .setName('Zettelkasten ID field name')
      .setDesc('The frontmatter field that stores your Zettelkasten ID.')
      .addText(text => text.setValue(this.plugin.settings.zkIdField).onChange(async value => {
        this.plugin.settings.zkIdField = value.trim() || DEFAULT_SETTINGS.zkIdField;
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl)
      .setName('Zettelkasten title field name')
      .setDesc('The frontmatter field that stores your Zettelkasten title.')
      .addText(text => text.setValue(this.plugin.settings.zkTitleField).onChange(async value => {
        this.plugin.settings.zkTitleField = value.trim() || DEFAULT_SETTINGS.zkTitleField;
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl)
      .setName('Delimiters')
      .setDesc('Separate delimiters with commas. Mixed delimiters in an ID are treated equally.')
      .addText(text => text.setValue(this.plugin.settings.delimiters).onChange(async value => {
        this.plugin.settings.delimiters = parseDelimiters(value).join(',');
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl)
      .setName('Creation date field name')
      .setDesc('The frontmatter field used to calculate each tree\'s earliest creation date.')
      .addText(text => text.setValue(this.plugin.settings.dateCreatedField).onChange(async value => {
        this.plugin.settings.dateCreatedField = value.trim() || DEFAULT_SETTINGS.dateCreatedField;
        await this.plugin.saveSettings();
      }));
    new Setting(containerEl)
      .setName('Creation date format')
      .setDesc('Use the date format used by your vault, for example YYYYMMDDHHmm.')
      .addText(text => text.setValue(this.plugin.settings.dateFormat).onChange(async value => {
        if (isSupportedDateFormat(value.trim())) {
          this.plugin.settings.dateFormat = value.trim();
          await this.plugin.saveSettings();
        }
      }));
    
    // ── 1. 思维导图展开设置 ──────────────────────────────────
    new Setting(containerEl).setName('Expansion layers').setHeading();

    new Setting(containerEl)
      .setName('Toolbar position')
      .setDesc('Auto places the toolbar at the top, then moves it to the lower left when the pane is narrow.')
      .addDropdown(dropdown => dropdown
        .addOption('auto', 'Auto')
        .addOption('top', 'Horizontal top')
        .addOption('bottom', 'Horizontal bottom')
        .addOption('left-bottom', 'Vertical lower left')
        .addOption('right-bottom', 'Vertical lower right')
        .setValue(this.plugin.settings.toolbarPosition)
        .onChange(async value => {
          this.plugin.settings.toolbarPosition = value as ToolbarPosition;
          await this.plugin.saveSettings();
        }));

	new Setting(containerEl)
	.setName('Default Backward Expansion Layers')
	.setDesc('How many layers to expand backward when a node is selected，999 = MAX。')
	.addText(text => text
		.setPlaceholder('999')
		.setValue(String(this.plugin.settings.defaultExpandFrom))
		.onChange(async (val) => {
		const n = parseLayerInput(val);
		if (n !== null) {
			this.plugin.settings.defaultExpandFrom = n;
			await this.plugin.saveSettings();
		}
		})
	);

	new Setting(containerEl)
	.setName('Default Forward Expansion Layers')
	.setDesc('How many layers to expand forward when in focus mode, or total layers expanded when in full-tree mode，999 = MAX。')
	.addText(text => text
		.setPlaceholder('3')
		.setValue(String(this.plugin.settings.defaultLayer))
		.onChange(async (val) => {
		const n = parseLayerInput(val);
		if (n !== null) {
			this.plugin.settings.defaultLayer = n;
			await this.plugin.saveSettings();
		}
		})
	);

    // ── 2. 节点显示内容 ──────────────────────────────────────
    new Setting(containerEl).setName('Node labels').setHeading();
    containerEl.createEl('p', {
      text: 'Select 1–3 fields. With 2 fields: shown in 1 line. With 3 fields: ZK ID + filename on line 1, ZK Title on line 2',
      cls: 'setting-item-description',
    });

    const nodeFields: { key: NodeDisplayField; label: string }[] = [
      { key: 'zkId',    label: 'Zettelkasten ID' },
      { key: 'zkTitle', label: 'Zettelkasten Title' },
      { key: 'fileName', label: 'File Name' },
    ];
    for (const { key, label } of nodeFields) {
      new Setting(containerEl)
        .setName(label)
        .addToggle(toggle => toggle
          .setValue(this.plugin.settings.nodeDisplayFields.includes(key))
          .onChange(async (val) => {
            const fields = this.plugin.settings.nodeDisplayFields;
            if (val) {
              if (!fields.includes(key)) fields.push(key);
            } else {
              // 至少保留 1 项
              if (fields.length > 1) {
                this.plugin.settings.nodeDisplayFields = fields.filter(f => f !== key);
              } else {
                // 不允许全部关掉，toggle 回弹
                toggle.setValue(true);
                return;
              }
            }
            await this.plugin.saveSettings();
          })
        );
    }

    // ── 3. 鼠标悬浮显示内容 ─────────────────────────────────
    new Setting(containerEl).setName('Hover tooltip').setHeading();
    containerEl.createEl('p', {
      // text: '无标题时始终 fallback 显示文件名。',
      cls: 'setting-item-description',
    });

    const tooltipFields: { key: TooltipField; label: string }[] = [
      { key: 'zkId',    label: 'Zettelkasten ID' },
      { key: 'zkTitle', label: 'Zettelkasten Title' },
      { key: 'fileName', label: 'File Name' },
    ];
    for (const { key, label } of tooltipFields) {
      new Setting(containerEl)
        .setName(label)
        .addToggle(toggle => toggle
          .setValue(this.plugin.settings.tooltipFields.includes(key))
          .onChange(async (val) => {
            const fields = this.plugin.settings.tooltipFields;
            if (val) {
              if (!fields.includes(key)) fields.push(key);
            } else {
              this.plugin.settings.tooltipFields = fields.filter(f => f !== key);
            }
            await this.plugin.saveSettings();
          })
        );
    }

    // ── 4. 卡片链接区 ────────────────────────────────────────
    new Setting(containerEl).setName('Card preview').setHeading();

    new Setting(containerEl)
      .setName('Show Same-Tree Links')
      .setDesc('Show links to notes within the same ZK tree in the card footer')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showInnerLinks)
        .onChange(async (val) => {
          this.plugin.settings.showInnerLinks = val;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName('Show Cross-Tree Links')
      .setDesc('Show links to notes in other ZK trees in the card footer')
      .addToggle(toggle => toggle
        .setValue(this.plugin.settings.showOuterLinks)
        .onChange(async (val) => {
          this.plugin.settings.showOuterLinks = val;
          await this.plugin.saveSettings();
        })
      );

    // ── 5. 节点颜色 ──────────────────────────────────────────
    new Setting(containerEl).setName('Colors').setHeading();
    containerEl.createEl('p', {
      text: 'Colors apply to node connections',
      cls: 'setting-item-description',
    });

    const colorSettings: { key: keyof Pick<ZkMindMapSettings, 'colorRoot' | 'colorVirtual' | 'colorError' | 'colorNormal' | 'colorSelected'>; label: string; desc: string }[] = [
      { key: 'colorRoot',     label: 'Root Node Color',          desc: 'Nodes at the root of a ZK tree' },
      { key: 'colorVirtual',  label: 'Virtual Node Color',        desc: 'Auto-generated placeholder nodes for missing chain links' },
      { key: 'colorError',    label: 'Error Node Color',          desc: 'Nodes whose ZK ID belongs to multiple files' },
      { key: 'colorNormal',   label: 'Normal Node Color',        desc: 'Regular note nodes' },
      { key: 'colorSelected', label: 'Selected Node Color',        desc: 'Colors for selected node in focus mode' },
    ];
    for (const { key, label, desc } of colorSettings) {
      new Setting(containerEl)
        .setName(label)
        .setDesc(desc)
        .addColorPicker(picker => picker
          .setValue(pickerColor(this.plugin.settings[key], containerEl))
          .onChange(async (val) => {
            this.plugin.settings[key] = val;
            await this.plugin.saveSettings();
          })
        );
    }
  }
}
