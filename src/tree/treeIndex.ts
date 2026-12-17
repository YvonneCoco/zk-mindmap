import { compareZkId, compareZkRootId, getTreeParentId, getTreeRootId, type ZkIdParserOptions } from '../zkParser';
import type { TreeIndex, ZkDisplayNode, ZkEntry, ZkNode } from './types';

export function getDisplayKey(normalizedId: string): string {
	return `group:${normalizedId}`;
}

export function buildTreeIndex(entries: readonly ZkEntry[], options: ZkIdParserOptions = {}): TreeIndex {
	const uniqueEntries = [...new Map(entries.map(entry => [entry.file.path, entry])).values()];
	uniqueEntries.sort((a, b) => compareZkId(a.id, b.id, options) || a.file.path.localeCompare(b.file.path));
	const index: TreeIndex = {
		options, entries: uniqueEntries, nodes: new Map(), nodesById: new Map(),
		childrenByParent: new Map(), displayNodes: new Map(), displayKeyById: new Map(),
		displayChildrenByParent: new Map(), displayRootKeys: [], trees: new Map(), rootKeys: [],
	};
	const addNode = (node: ZkNode) => {
		index.nodes.set(node.key, node);
		const keys = index.nodesById.get(node.normalizedId) ?? [];
		keys.push(node.key);
		index.nodesById.set(node.normalizedId, keys);
	};
	for (const entry of uniqueEntries) {
		addNode({
			key: entry.key, id: entry.id, normalizedId: entry.normalizedId, rootId: entry.rootId,
			parentId: getTreeParentId(entry.normalizedId, options), entry,
			virtual: false, duplicate: false, isRoot: entry.normalizedId === entry.rootId,
		});
		const tree = index.trees.get(entry.rootId) ?? { rootId: entry.rootId, entries: [], rootKeys: [], noteCount: 0 };
		tree.entries.push(entry);
		tree.noteCount += 1;
		index.trees.set(entry.rootId, tree);
	}
	// Register every real file before adding ancestors, so input order cannot create a false placeholder.
	for (const entry of uniqueEntries) {
		let parent = getTreeParentId(entry.normalizedId, options);
		while (parent !== null && !index.nodesById.has(parent)) {
			const rootId = getTreeRootId(parent, options);
			const parentId = getTreeParentId(parent, options);
			addNode({
				key: `virtual:${parent}`, id: parent, normalizedId: parent, rootId, parentId,
				entry: null, virtual: true, duplicate: false, isRoot: parent === rootId,
			});
			parent = parentId;
		}
	}
	for (const node of index.nodes.values()) {
		node.duplicate = !node.virtual && (index.nodesById.get(node.normalizedId)?.length ?? 0) > 1;
		if (node.parentId === null) {
			index.rootKeys.push(node.key);
			index.trees.get(node.rootId)?.rootKeys.push(node.key);
		} else {
			const children = index.childrenByParent.get(node.parentId) ?? [];
			children.push(node.key);
			index.childrenByParent.set(node.parentId, children);
		}
	}
	const compareKeys = (a: string, b: string) => {
		const left = index.nodes.get(a)!;
		const right = index.nodes.get(b)!;
		return compareZkId(left.id, right.id, options) || left.key.localeCompare(right.key);
	};
	const compareRootKeys = (a: string, b: string) => {
		const left = index.nodes.get(a)!;
		const right = index.nodes.get(b)!;
		return compareZkRootId(left.id, right.id, options) || left.key.localeCompare(right.key);
	};
	index.rootKeys.sort(compareRootKeys);
	for (const children of index.childrenByParent.values()) children.sort(compareKeys);

	for (const [normalizedId, keys] of index.nodesById) {
		const members = keys.map(key => index.nodes.get(key)!).filter(Boolean);
		const entries = members.flatMap(node => node.entry ? [node.entry] : []);
		const virtualNode = members.find(node => node.virtual) ?? null;
		const representative = entries[0];
		const source = members[0]!;
		const display: ZkDisplayNode = {
			key: getDisplayKey(normalizedId),
			id: representative?.id ?? source.id,
			normalizedId,
			rootId: source.rootId,
			parentId: source.parentId,
			entries,
			virtualNode,
			virtual: entries.length === 0,
			duplicate: entries.length > 1,
			isRoot: source.isRoot,
		};
		index.displayNodes.set(display.key, display);
		index.displayKeyById.set(normalizedId, display.key);
	}
	const compareDisplayKeys = (a: string, b: string) => {
		const left = index.displayNodes.get(a)!;
		const right = index.displayNodes.get(b)!;
		return compareZkId(left.id, right.id, options) || left.normalizedId.localeCompare(right.normalizedId);
	};
	const compareDisplayRootKeys = (a: string, b: string) => {
		const left = index.displayNodes.get(a)!;
		const right = index.displayNodes.get(b)!;
		return compareZkRootId(left.id, right.id, options) || left.normalizedId.localeCompare(right.normalizedId);
	};
	for (const display of index.displayNodes.values()) {
		if (display.parentId === null) {
			index.displayRootKeys.push(display.key);
		} else {
			const children = index.displayChildrenByParent.get(display.parentId) ?? [];
			children.push(display.key);
			index.displayChildrenByParent.set(display.parentId, children);
		}
	}
	index.displayRootKeys.sort(compareDisplayRootKeys);
	for (const children of index.displayChildrenByParent.values()) children.sort(compareDisplayKeys);
	return index;
}

export function getNodeChildren(index: TreeIndex, key: string): string[] {
	const node = index.nodes.get(key);
	return node ? index.childrenByParent.get(node.normalizedId) ?? [] : [];
}

export function getDisplayChildren(index: TreeIndex, key: string): string[] {
	const node = index.displayNodes.get(key);
	return node ? index.displayChildrenByParent.get(node.normalizedId) ?? [] : [];
}

export function getNoteCount(index: TreeIndex, focusKey: string | null = null): number {
	if (focusKey === null) return index.entries.length;
	const node = index.nodes.get(focusKey);
	return node ? index.trees.get(node.rootId)?.noteCount ?? 0 : 0;
}
