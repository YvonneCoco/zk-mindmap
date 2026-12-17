import { BasesView, type QueryController } from 'obsidian';
import type ZkMindMapPlugin from '../main';

/** Query data stays on BasesView; deferred renders always read the newest result. */
export abstract class ManagedBasesView extends BasesView {
	protected wrap: HTMLElement;
	protected plugin: ZkMindMapPlugin;
	private pending = false;
	private rendered = false;
	private stopped = false;
	private queued = false;
	private sourceUpdateQueued = false;
	private sourceUpdateTimer: ReturnType<typeof setTimeout> | null = null;

	constructor(controller: QueryController, parent: HTMLElement, plugin: ZkMindMapPlugin, className: string) {
		super(controller);
		this.plugin = plugin;
		this.wrap = parent.createDiv(className);
	}

	onload(): void {
		this.stopped = false;
		this.rendered = false;
		const check = () => this.scheduleVisibleUpdate();
		this.registerEvent(this.app.workspace.on('layout-change', check));
		this.registerEvent(this.app.workspace.on('active-leaf-change', check));
		this.registerEvent(this.app.workspace.on('resize', check));
		this.register(this.plugin.settingsChanges.subscribe(() => { this.pending = true; }));
		if (this.watchSourceChanges()) {
			// Bases replaces `data` when its query has caught up with a vault change.
			// Defer one turn so this also sees the new result, while still covering
			// metadata changes to entries that remain in the current result.
			const schedule = () => this.scheduleSourceUpdate();
			if (typeof this.app.metadataCache?.on === 'function') {
				this.registerEvent(this.app.metadataCache.on('changed', schedule));
				this.registerEvent(this.app.metadataCache.on('deleted', schedule));
			}
			if (typeof this.app.vault?.on === 'function') {
				this.registerEvent(this.app.vault.on('rename', schedule));
				this.registerEvent(this.app.vault.on('delete', schedule));
			}
		}
		// Also catches embedded Bases and pane visibility changes with no active-leaf change.
		const observer = new ResizeObserver(check);
		observer.observe(this.wrap);
		this.register(() => observer.disconnect());
	}

	onunload(): void {
		this.stopped = true;
		this.pending = false;
		this.sourceUpdateQueued = false;
		if (this.sourceUpdateTimer !== null) clearTimeout(this.sourceUpdateTimer);
		this.sourceUpdateTimer = null;
		this.wrap.empty();
	}

	/** Views whose output reads MetadataCache fields can opt into saved-file updates. */
	protected watchSourceChanges(): boolean { return false; }

	private scheduleSourceUpdate(): void {
		if (this.stopped || this.sourceUpdateQueued) return;
		this.sourceUpdateQueued = true;
		this.sourceUpdateTimer = setTimeout(() => {
			this.sourceUpdateTimer = null;
			this.sourceUpdateQueued = false;
			if (!this.stopped) this.onDataUpdated();
		}, 0);
	}

	private scheduleVisibleUpdate(): void {
		if (this.stopped || this.queued) return;
		this.queued = true;
		queueMicrotask(() => {
			this.queued = false;
			if (!this.stopped && this.pending && this.wrap.isShown()) this.onDataUpdated();
		});
	}

	onDataUpdated(): void {
		this.update(false);
	}

	protected refresh(): void {
		this.update(true);
	}

	private update(force: boolean): void {
		if (this.stopped || !this.data) return;
		if (!force && this.rendered && !this.wrap.isShown()) {
			this.pending = true;
			return;
		}
		this.renderView();
		this.rendered = true; // Empty results also count as a completed render.
		this.pending = false;
	}

	protected abstract renderView(): void;
}
