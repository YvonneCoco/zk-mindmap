import { Component, type HoverParent, type HoverPopover, type QueryController, TFile } from 'obsidian';
import { Transformer } from 'markmap-lib';
import { renderMindmap, type MindmapRendererController } from './mindmap/renderer';
import { createToolbarUiState, renderMindmapToolbar, type MindmapToolbarController } from './mindmap/toolbar';
import { collectZkEntries } from './tree/entries';
import { buildRenderForest } from './tree/renderTree';
import { buildTreeIndex } from './tree/treeIndex';
import type { ZkEntry } from './tree/types';
import { CardPreview } from './ui/cardPreview';
import { ManagedBasesView } from './ui/managedBasesView';
import { MindmapState } from './ui/mindmapState';
import { renderForestMarkdown } from './ui/nodePresentation';
import type ZkMindMapPlugin from './main';

export const ZK_MINDMAP_VIEW_TYPE = 'zk-mindmap';

export class ZkMindMapView extends ManagedBasesView implements HoverParent {
	readonly type = ZK_MINDMAP_VIEW_TYPE;
	hoverPopover: HoverPopover | null = null;
	private activeNodeKey: string | null = null;
	private card: CardPreview | null = null;
	private renderScope: Component | null = null;
	private readonly state: MindmapState;
	private readonly toolbarUi = createToolbarUiState();
	private lastRenderSignature: string | null = null;
	private lastConfigSignature: string | null = null;
	private renderer: MindmapRendererController | null = null;
	private toolbar: MindmapToolbarController | null = null;
	private incrementalRefresh = false;

	constructor(controller: QueryController, parentEl: HTMLElement, plugin: ZkMindMapPlugin) {
		super(controller, parentEl, plugin, 'zk-mindmap-wrap');
		this.state = new MindmapState(plugin.settings.defaultExpandFrom, plugin.settings.defaultLayer);
	}

	private parserOptions() {
		return { delimiters: this.plugin.settings.delimiters };
	}

	onunload(): void {
		this.lastRenderSignature = null;
		this.lastConfigSignature = null;
		this.clearRender();
		super.onunload();
	}

	protected refresh(): void {
		this.lastRenderSignature = null;
		super.refresh();
	}

	protected watchSourceChanges(): boolean { return true; }

	private refreshPreservingState(): void {
		this.incrementalRefresh = true;
		try { super.refresh(); } finally { this.incrementalRefresh = false; }
	}

	private clearRender(): void {
		this.closeCardPanel();
		if (this.renderScope) this.removeChild(this.renderScope);
		this.renderScope = null;
		this.renderer = null;
		this.toolbar = null;
	}

	protected renderView(): void {
		const entries = collectZkEntries(this.data, this.app.metadataCache, this.plugin.settings);
		const signature = this.getRenderSignature(entries);
		const configSignature = this.getConfigSignature();
		// Bases may publish a new result for every editor keystroke even when the
		// tree-facing IDs, titles and files are unchanged. Keep the current map in
		// that case so editing another pane does not repeatedly flash the SVG.
		if (!this.incrementalRefresh && signature === this.lastRenderSignature && configSignature === this.lastConfigSignature) return;
		const index = buildTreeIndex(entries, this.parserOptions());
		this.state.removeMissing(new Set(index.nodes.keys()));
		if (this.toolbarUi.searchSelected && !this.state.pending.focusKey) {
			this.toolbarUi.searchSelected = false;
			this.toolbarUi.searchQuery = '';
		}
		if (entries.length === 0) {
			this.clearRender();
			this.wrap.empty();
			this.wrap.createEl('p', {
				text: `No data. Ensure the Bases filter includes a non-empty ${this.plugin.settings.zkIdField} field.`,
				cls: 'zk-empty-msg',
			});
			this.lastRenderSignature = signature;
			this.lastConfigSignature = configSignature;
			return;
		}

		const applied = this.state.applied;
		const forest = buildRenderForest(index, applied.focusKey, applied.before, applied.after >= 999 ? -1 : applied.after);
		const markdown = renderForestMarkdown(forest, this.plugin.settings.nodeDisplayFields, applied.focusKey);
		const { root } = new Transformer().transform(markdown);
		if (this.renderer && this.toolbar && this.lastRenderSignature !== null && configSignature === this.lastConfigSignature) {
			this.renderer.update(index, root, applied, this.incrementalRefresh);
			this.toolbar.updateIndex(index);
			if (this.activeNodeKey && !index.nodes.has(this.activeNodeKey)) this.closeCardPanel();
			this.lastRenderSignature = signature;
			return;
		}

		this.clearRender();
		const scope = this.addChild(new Component());
		this.renderScope = scope;
		this.wrap.empty();
		this.toolbar = renderMindmapToolbar({
			scope, wrap: this.wrap, index, state: this.state, ui: this.toolbarUi,
			settings: this.plugin.settings, refresh: () => this.refresh(),
			refreshPreservingState: () => this.refreshPreservingState(),
		});
		this.renderer = renderMindmap({
			scope, wrap: this.wrap, index, root, settings: this.plugin.settings, applied,
			onNodeClick: node => {
				if (this.activeNodeKey === node.key) this.closeCardPanel();
				else {
					this.openCardPanel(node.entry?.file ?? null, node.id);
					this.activeNodeKey = node.key;
				}
			},
			onNodeDoubleClick: node => {
				if (node.entry) void this.app.workspace.openLinkText(node.entry.file.path, '', true);
			},
		});
		this.lastRenderSignature = signature;
		this.lastConfigSignature = configSignature;
	}

	private getRenderSignature(entries: ZkEntry[]): string {
		return JSON.stringify(entries
				.map(entry => [entry.file.path, entry.file.basename, entry.id, entry.title, entry.normalizedId, entry.rootId])
				.sort((left, right) => left[0]!.localeCompare(right[0]!)));
	}

	private getConfigSignature(): string {
		return JSON.stringify({
			delimiters: this.plugin.settings.delimiters,
			toolbarPosition: this.plugin.settings.toolbarPosition,
			nodeDisplayFields: this.plugin.settings.nodeDisplayFields,
			tooltipFields: this.plugin.settings.tooltipFields,
			colors: [
				this.plugin.settings.colorSelected,
				this.plugin.settings.colorError,
				this.plugin.settings.colorVirtual,
				this.plugin.settings.colorRoot,
				this.plugin.settings.colorNormal,
			],
		});
	}

	private closeCardPanel(): void {
		if (this.card) this.removeChild(this.card);
		this.card = null;
		this.activeNodeKey = null;
	}

	private openCardPanel(file: TFile | null, nodeId = ''): void {
		this.closeCardPanel();
		const card = this.addChild(new CardPreview(this.app, this.wrap, this.plugin.settings, () => this.closeCardPanel()));
		this.card = card;
		void card.show(file, nodeId);
	}
}
