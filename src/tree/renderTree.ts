import type { TreeIndex, ZkRenderNode } from './types';
import { getDisplayChildren } from './treeIndex';

export function buildSubtree(index: TreeIndex, key: string, depth = -1): ZkRenderNode {
	const displayNode = index.displayNodes.get(key);
	if (!displayNode) throw new Error(`Unknown ZK display node: ${key}`);
	return {
		node: displayNode,
		children: depth === 0 ? [] : getDisplayChildren(index, key)
			.map(child => buildSubtree(index, child, depth > 0 ? depth - 1 : -1)),
	};
}

/** Builds one branch per normalized ID while retaining every file identity inside its display node. */
export function buildRenderForest(index: TreeIndex, focusKey: string | null, before: number, after: number): ZkRenderNode[] {
	const focus = focusKey ? index.nodes.get(focusKey) : undefined;
	if (!focus) return index.displayRootKeys.map(key => buildSubtree(index, key));
	const chain = [focus.normalizedId];
	let parentId = focus.parentId;
	while (parentId !== null && chain.length <= before) {
		chain.unshift(parentId);
		const parentKey = index.displayKeyById.get(parentId);
		parentId = parentKey ? index.displayNodes.get(parentKey)?.parentId ?? null : null;
	}
	const buildLevel = (key: string, level: number): ZkRenderNode => {
		const node = index.displayNodes.get(key)!;
		if (level === chain.length - 1) return buildSubtree(index, key, after);
		return {
			node,
			children: getDisplayChildren(index, key).map(child =>
				index.displayNodes.get(child)?.normalizedId === chain[level + 1]
					? buildLevel(child, level + 1) : buildSubtree(index, child)),
		};
	};
	const boundaryKey = index.displayKeyById.get(chain[0]!);
	if (!boundaryKey) return [];
	const boundary = index.displayNodes.get(boundaryKey)!;
	const peers = boundary.parentId === null
		? index.displayRootKeys.filter(key => index.displayNodes.get(key)?.rootId === focus.rootId)
		: index.displayChildrenByParent.get(boundary.parentId) ?? [];
	return peers.map(key => key === boundaryKey ? buildLevel(key, 0) : buildSubtree(index, key));
}
