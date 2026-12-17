import { Component } from 'obsidian';
import type { INode, IPureNode } from 'markmap-common';
import { Markmap } from 'markmap-view';
import type { ZkMindMapSettings } from '../settings';
import type { TreeIndex, ZkNode } from '../tree/types';
import { createNodeClickHandler } from '../ui/nodeClicks';
import { getDisplayNodeColor, getNodeTooltip, groupKeyFromContent } from '../ui/nodePresentation';
import type { MindmapRange } from '../ui/mindmapState';

interface RendererOptions {
	scope: Component;
	wrap: HTMLElement;
	index: TreeIndex;
	root: Parameters<typeof Markmap.create>[2];
	settings: ZkMindMapSettings;
	applied: MindmapRange;
	onNodeClick: (node: ZkNode) => void;
	onNodeDoubleClick: (node: ZkNode) => void;
}

export interface MindmapRendererController {
	update(index: TreeIndex, root: IPureNode, applied: MindmapRange, revealFocus: boolean): void;
}

function visibleNodeKey(node: Pick<IPureNode, 'content'>): string {
	return groupKeyFromContent(node.content) ?? `content:${node.content}`;
}

function reconcileTree(current: INode, next: IPureNode, initialExpandLevel: number): INode {
	const existing = new Map<string, INode>();
	let nextId = 0;
	const collect = (node: INode) => {
		existing.set(visibleNodeKey(node), node);
		nextId = Math.max(nextId, node.state.id);
		for (const child of node.children ?? []) collect(child);
	};
	collect(current);

	const merge = (node: IPureNode, depth: number, parentPath: string): INode => {
		const identity = visibleNodeKey(node);
		const previous = existing.get(identity);
		const id = previous?.state.id ?? ++nextId;
		const path = parentPath ? `${parentPath}.${id}` : String(id);
		const fold = previous?.payload?.fold ?? (initialExpandLevel >= 0 && depth >= initialExpandLevel ? 1 : undefined);
		const payload = { ...node.payload };
		if (fold === undefined) delete payload.fold;
		else payload.fold = fold;
		const merged = {
			content: node.content,
			payload,
			children: [] as INode[],
			state: previous?.state ?? {
				id,
				key: `zk:${identity}`,
				path,
				depth,
				size: [0, 0],
				rect: { x: 0, y: 0, width: 0, height: 0 },
			},
		} satisfies INode;
		// Markmap only populates foreignObject HTML on enter. Give changed
		// content a new DOM key while retaining its fold and layout state.
		if (previous && previous.content !== node.content) {
			merged.state = { ...merged.state, key: `zk:${identity}:${node.content}` };
		}
		Object.assign(merged.state, { depth, path });
		merged.children = (node.children ?? []).map(child => merge(child, depth + 1, path));
		return merged;
	};

	return merge(next, 1, '');
}

export function renderMindmap({ scope, wrap, index, root, settings, applied, onNodeClick, onNodeDoubleClick }: RendererOptions): MindmapRendererController {
	let currentIndex = index;
	let currentApplied = applied;
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGElement;
	svg.style.width = '100%'; svg.style.height = '100%';
	wrap.appendChild(svg);
	wrap.style.setProperty('--zk-color-selected', settings.colorSelected);
	wrap.style.setProperty('--zk-color-error', settings.colorError);
	wrap.style.setProperty('--zk-color-virtual', settings.colorVirtual);
	wrap.style.setProperty('--zk-color-root', settings.colorRoot);
	wrap.style.setProperty('--zk-color-normal', settings.colorNormal);
	const getExpandLevel = () => {
		const multiTreeAdjustment = !currentApplied.focusKey && currentIndex.displayRootKeys.length > 1 ? 1 : 0;
		return currentApplied.focusKey ? -1 : currentApplied.after >= 999 ? -1 : currentApplied.after + multiTreeAdjustment;
	};
	const map = Markmap.create(svg, {
		initialExpandLevel: getExpandLevel(),
		maxWidth: 300,
		duration: 300,
		color: node => {
			const key = groupKeyFromContent(node.content);
			return getDisplayNodeColor(key ? currentIndex.displayNodes.get(key) : undefined, currentApplied.focusKey, settings);
		},
	}, root);
	scope.register(() => map.destroy());
	const fitTimer = setTimeout(() => { void map.fit(); }, 100);
	scope.register(() => clearTimeout(fitTimer));

	const tooltip = wrap.createDiv('zk-tooltip');
	tooltip.style.display = 'none';
	const nodeFromTarget = (target: EventTarget | null): ZkNode | undefined => {
		const element = target as Element | null;
		const encoded = element?.closest?.('[data-zkkey]')?.getAttribute('data-zkkey');
		if (!encoded) return undefined;
		try { return currentIndex.nodes.get(decodeURIComponent(encoded)); } catch { return undefined; }
	};
	const clicks = createNodeClickHandler(onNodeClick, onNodeDoubleClick);
	scope.register(clicks.cancel);
	const registerSvgEvent = <K extends keyof SVGElementEventMap>(type: K, listener: (event: SVGElementEventMap[K]) => void) => {
		svg.addEventListener(type, listener);
		scope.register(() => svg.removeEventListener(type, listener));
	};
	registerSvgEvent('click', event => {
		const node = nodeFromTarget(event.target);
		if (node && !node.virtual) clicks.click(node);
	});
	registerSvgEvent('pointermove', event => {
		const node = nodeFromTarget(event.target);
		const text = node ? getNodeTooltip(node, settings.tooltipFields) : '';
		if (!text) { tooltip.style.display = 'none'; return; }
		tooltip.setText(text);
		tooltip.style.display = 'block';
		const rect = wrap.getBoundingClientRect();
		tooltip.style.left = `${event.clientX - rect.left + 14}px`;
		tooltip.style.top = `${event.clientY - rect.top + 14}px`;
	});
	registerSvgEvent('mouseleave', () => { tooltip.style.display = 'none'; });

	return {
		update(nextIndex, nextRoot, nextApplied, revealFocus) {
			currentIndex = nextIndex;
			currentApplied = nextApplied;
			if (!map.state.data) return;
			map.state.data = reconcileTree(map.state.data, nextRoot, getExpandLevel());
			const focus = revealFocus && nextApplied.focusKey ? nextIndex.nodes.get(nextApplied.focusKey) : undefined;
			const targetKey = focus ? nextIndex.displayKeyById.get(focus.normalizedId) : undefined;
			const reveal = (node: INode): boolean => {
				if (targetKey && groupKeyFromContent(node.content) === targetKey) return true;
				if (!(node.children ?? []).some(reveal)) return false;
				node.payload = { ...node.payload, fold: 0 };
				return true;
			};
			if (targetKey) reveal(map.state.data);
			void map.renderData();
		},
	};
}
