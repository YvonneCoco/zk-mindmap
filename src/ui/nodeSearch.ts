import { compareZkId } from '../zkParser';
import type { TreeIndex, ZkNode } from '../tree/types';

export function searchNodes(index: TreeIndex, query: string): ZkNode[] {
	const q = query.trim().toLowerCase();
	if (!q) return [];
	return index.entries
		.filter(entry => [entry.id, entry.title, entry.file.basename, entry.file.path]
			.some(value => value.toLowerCase().includes(q)))
		.sort((a, b) => compareZkId(a.id, b.id, index.options) || a.file.path.localeCompare(b.file.path))
		.slice(0, 20)
		.map(entry => index.nodes.get(entry.key)!);
}

export function getSearchLabel(node: ZkNode): string {
	if (!node.entry) return node.id;
	const fileLabel = node.duplicate ? node.entry.file.path : node.entry.file.basename;
	return `${node.id}　${fileLabel} | ${node.entry.title}`;
}
