import type { ZkNode } from '../tree/types';

/** A double click must target the same file, not merely the same ZK ID. */
export function createNodeClickHandler(preview: (node: ZkNode) => void, open: (node: ZkNode) => void, delay = 250) {
	let timer: ReturnType<typeof setTimeout> | null = null;
	let pending: ZkNode | null = null;
	const cancel = () => {
		if (timer !== null) clearTimeout(timer);
		timer = null;
		pending = null;
	};
	return {
		click(node: ZkNode) {
			const previous = pending;
			cancel();
			if (previous?.key === node.key) {
				if (node.entry) open(node);
				return;
			}
			pending = node;
			timer = setTimeout(() => {
				cancel();
				preview(node);
			}, delay);
		},
		cancel,
	};
}
