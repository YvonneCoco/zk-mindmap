export let latestRender: {
	root: { content: string; children?: any[] };
	options: { color: (node: { content: string }) => string; initialExpandLevel: number };
};
interface MockNode {
	content: string;
	payload?: { fold?: number };
	children: MockNode[];
	state: { id: number; key: string; path: string; depth: number; size: [number, number]; rect: { x: number; y: number; width: number; height: number } };
}

export const instances: { destroyed: boolean; fits: number; updates: number; state: { data?: MockNode } }[] = [];

function initialize(root: { content: string; payload?: { fold?: number }; children?: any[] }, expandLevel: number): MockNode {
	let id = 0;
	const visit = (node: typeof root, depth: number, parentPath: string): MockNode => {
		const nodeId = ++id;
		const path = parentPath ? `${parentPath}.${nodeId}` : String(nodeId);
		const payload = { ...node.payload };
		if (expandLevel >= 0 && depth >= expandLevel) payload.fold = 1;
		return {
			content: node.content,
			payload,
			children: (node.children ?? []).map(child => visit(child, depth + 1, path)),
			state: { id: nodeId, key: `mock:${nodeId}`, path, depth, size: [0, 0], rect: { x: 0, y: 0, width: 0, height: 0 } },
		};
	};
	return visit(root, 1, '');
}

export const Markmap = {
	create(_svg: unknown, options: typeof latestRender.options, root: typeof latestRender.root) {
		latestRender = { options, root };
		const state = { destroyed: false, fits: 0, updates: 0, state: { data: initialize(root, options.initialExpandLevel) } };
		instances.push(state);
		return {
			state: state.state,
			fit() { state.fits++; },
			renderData() { state.updates++; return Promise.resolve(); },
			destroy() { state.destroyed = true; },
		};
	},
};
