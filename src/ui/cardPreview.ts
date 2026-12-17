import { Component, MarkdownRenderer, TFile, type App } from 'obsidian';
import type { ZkMindMapSettings } from '../settings';
import { readZkFields } from '../tree/entries';
import { compareZkId, isSameTree } from '../zkParser';

export interface PreviewLink { id: string; title: string; path: string }

export function partitionPreviewLinks(
	sourcePath: string, sourceId: string, candidates: readonly PreviewLink[], settings: Pick<ZkMindMapSettings, 'delimiters'>,
): { inner: PreviewLink[]; outer: PreviewLink[] } {
	const inner: PreviewLink[] = [], outer: PreviewLink[] = [];
	for (const link of candidates) {
		if (link.path === sourcePath) continue;
		(isSameTree(link.id, sourceId, settings) ? inner : outer).push(link);
	}
	for (const links of [inner, outer]) links.sort((a, b) => compareZkId(a.id, b.id, settings) || a.path.localeCompare(b.path));
	return { inner, outer };
}

/** One component per preview, including its Markdown children and DOM listeners. */
export class CardPreview extends Component {
	private panel: HTMLElement;
	private closed = false;

	constructor(
		private app: App,
		wrap: HTMLElement,
		private settings: ZkMindMapSettings,
		private close: () => void,
	) {
		super();
		this.panel = wrap.createDiv('zk-card-panel');
	}

	onunload(): void {
		this.closed = true;
		this.panel.remove();
	}

	// Async Markdown processors can register cleanup after the preview was closed.
	register(callback: () => void): void {
		if (this.closed) callback();
		else super.register(callback);
	}

	addChild<T extends Component>(component: T): T {
		if (!this.closed) return super.addChild(component);
		component.unload();
		return component;
	}

	async show(file: TFile | null, nodeId: string): Promise<void> {
		const header = this.panel.createDiv('zk-card-header');
		const fields = file ? readZkFields(this.app.metadataCache.getFileCache(file)?.frontmatter, file.basename, this.settings) : null;
		const heading = header.createDiv('zk-card-heading');
		const firstLine = heading.createDiv('zk-card-heading-main');
		firstLine.createSpan({ cls: 'zk-card-id', text: fields?.id ?? nodeId });
		if (file) firstLine.createSpan({ cls: 'zk-card-file-name', text: file.basename });
		heading.createDiv({ cls: 'zk-card-title', text: fields?.title ?? '(Note not created)' });
		if (file) {
			const open = header.createEl('button', { cls: 'zk-card-open-btn', text: '↗', attr: { title: 'Open in new tab' } });
			this.registerDomEvent(open, 'click', () => { void this.app.workspace.openLinkText(file.path, '', true); });
		}
		const close = header.createEl('button', { cls: 'zk-card-open-btn', text: '×', attr: { title: 'Close preview' } });
		this.registerDomEvent(close, 'click', this.close);
		const body = this.panel.createDiv('zk-card-body');
		if (!file) {
			body.createEl('p', { cls: 'zk-virtual-msg', text: 'This note has not yet been created.' });
			return;
		}
		body.setText('Loading…');
		try {
			const raw = await this.app.vault.read(file);
			if (this.closed) return;
			body.empty();
			await MarkdownRenderer.render(this.app, raw.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '').trim(), body, file.path, this);
			if (this.closed) return;
			this.renderLinks(file, fields?.id ?? nodeId);
		} catch {
			if (!this.closed) {
				body.empty();
				body.setText('Unable to load this preview. Close it and try again.');
			}
		}
	}

	private renderLinks(file: TFile, id: string): void {
		const candidates: PreviewLink[] = [];
		for (const path of Object.keys(this.app.metadataCache.resolvedLinks[file.path] ?? {})) {
			const linked = this.app.vault.getAbstractFileByPath(path);
			if (!(linked instanceof TFile)) continue;
			const fields = readZkFields(this.app.metadataCache.getFileCache(linked)?.frontmatter, linked.basename, this.settings);
			if (!fields.id) continue;
			candidates.push({ id: fields.id, title: fields.title, path });
		}
		const { inner, outer } = partitionPreviewLinks(file.path, id, candidates, this.settings);
		const sections = [
			{ label: 'Cross-tree links', links: outer, show: this.settings.showOuterLinks },
			{ label: 'Same-tree links', links: inner, show: this.settings.showInnerLinks },
		].filter(section => section.show && section.links.length);
		if (!sections.length) return;
		const footer = this.panel.createDiv('zk-card-footer');
		for (const { label, links } of sections) {
			const section = footer.createDiv('zk-card-link-section');
			section.createEl('span', { cls: 'zk-link-section-label', text: label });
			const chips = section.createDiv('zk-card-link-chips');
			for (const link of links) {
				const chip = chips.createDiv('zk-card-link-chip');
				chip.createSpan({ cls: 'zk-chip-id', text: link.id });
				chip.createSpan({ cls: 'zk-chip-title', text: link.title });
				this.registerDomEvent(chip, 'click', () => { void this.app.workspace.openLinkText(link.path, '', true); });
			}
		}
	}
}
