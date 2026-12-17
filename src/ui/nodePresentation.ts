import type { ZkMindMapSettings, NodeDisplayField, TooltipField } from '../settings';
import type { ZkDisplayNode, ZkEntry, ZkNode, ZkRenderNode } from '../tree/types';

function escapeText(value: string): string {
	return value.replace(/[&<>"'[\]*_`~]/g, char => `&#${char.charCodeAt(0)};`).replace(/\r?\n/g, '<br>');
}

function entryLabel(entry: ZkEntry, fields: NodeDisplayField[], includeId: boolean, fileName = entry.file.basename): string {
	const title = entry.title || fileName;
	if (fields.length === 1) {
		const field = fields[0];
		return field === 'zkId' ? (includeId ? entry.id : fileName) : field === 'zkTitle' ? title : fileName;
	}
	if (fields.length === 2) {
		const values = fields.includes('zkId')
			? [includeId ? entry.id : fileName, fields.includes('zkTitle') ? title : fileName]
			: [fileName, title];
		return values.join('　');
	}
	return includeId ? `${entry.id}　${fileName}\n${title}` : `${fileName}　${title}`;
}

export function getNodeLabel(node: ZkNode, fields: NodeDisplayField[]): string {
	return node.entry ? entryLabel(node.entry, fields, true) : `(${node.id})`;
}

export function getNodeTooltip(node: ZkNode, fields: TooltipField[]): string {
	if (!node.entry) return `${node.id}　(Note not created)`;
	return [
		fields.includes('zkId') ? node.id : '',
		fields.includes('zkTitle') ? (node.entry.title || node.entry.file.basename) : '',
		fields.includes('fileName') && (!fields.includes('zkTitle') || node.entry.title !== node.entry.file.basename)
			? node.entry.file.basename : '',
	].filter(Boolean).join('　');
}

export function getDisplayNodeColor(node: ZkDisplayNode | undefined, focusKey: string | null, settings: ZkMindMapSettings): string {
	if (node?.entries.some(entry => entry.key === focusKey)) return settings.colorSelected;
	if (!node || node.virtual) return settings.colorVirtual;
	if (node.duplicate) return settings.colorError;
	return node.isRoot ? settings.colorRoot : settings.colorNormal;
}

export function getNodeColor(node: ZkNode | undefined, focusKey: string | null, settings: ZkMindMapSettings): string {
	if (node?.key === focusKey) return settings.colorSelected;
	if (!node || node.virtual) return settings.colorVirtual;
	if (node.duplicate) return settings.colorError;
	return node.isRoot ? settings.colorRoot : settings.colorNormal;
}

function decodeAttribute(content: string, attribute: string): string | null {
	const encoded = new RegExp(`${attribute}="([^"]+)"`).exec(content)?.[1];
	if (!encoded) return null;
	try { return decodeURIComponent(encoded); } catch { return null; }
}

export function nodeKeyFromContent(content: string): string | null {
	return decodeAttribute(content, 'data-zkkey');
}

export function groupKeyFromContent(content: string): string | null {
	return decodeAttribute(content, 'data-zkgroup');
}

function statusClass(node: ZkDisplayNode): string {
	if (node.virtual) return 'zk-node-virtual';
	if (node.duplicate) return 'zk-node-error';
	return node.isRoot ? 'zk-node-root' : 'zk-node-normal';
}

export function renderForestMarkdown(forest: ZkRenderNode[], fields: NodeDisplayField[], focusKey: string | null): string {
	const render = ({ node, children }: ZkRenderNode, depth: number): string => {
		const groupAttr = `data-zkgroup="${encodeURIComponent(node.key)}"`;
		let label: string;
		if (node.virtual) {
			const virtualKey = node.virtualNode?.key ?? `virtual:${node.normalizedId}`;
			label = `<span ${groupAttr} data-zkkey="${encodeURIComponent(virtualKey)}" class="zk-node-label zk-node-virtual">${escapeText(`(${node.id})`)}</span>`;
		} else if (node.duplicate) {
			const basenameCounts = new Map<string, number>();
			for (const entry of node.entries) basenameCounts.set(entry.file.basename, (basenameCounts.get(entry.file.basename) ?? 0) + 1);
			const rows = node.entries.map(entry => {
				const selected = entry.key === focusKey ? ' zk-focus-label' : '';
				const identity = (basenameCounts.get(entry.file.basename) ?? 0) > 1 ? entry.file.path : entry.file.basename;
				const detail = fields.includes('zkTitle') && entry.title !== entry.file.basename
					? `${identity}　${entry.title}` : identity;
				return `<span data-zkkey="${encodeURIComponent(entry.key)}" class="zk-file-row${selected}">${escapeText(detail)}</span>`;
			}).join('<br>');
			label = `<span ${groupAttr} class="zk-node-label zk-node-error"><span class="zk-group-id">${escapeText(node.normalizedId)}　⚠</span><br>${rows}</span>`;
		} else {
			const entry = node.entries[0]!;
			const selected = entry.key === focusKey ? ' zk-focus-label' : '';
			label = `<span ${groupAttr} data-zkkey="${encodeURIComponent(entry.key)}" class="zk-node-label ${statusClass(node)}${selected}">${escapeText(entryLabel(entry, fields, true))}</span>`;
		}
		return [`${'  '.repeat(depth)}- ${label}`, ...children.map(child => render(child, depth + 1))].join('\n');
	};
	return forest.length === 1 ? render(forest[0]!, 0) : `- <span class="zk-aux-root">ZK</span>\n${forest.map(node => render(node, 1)).join('\n')}`;
}
