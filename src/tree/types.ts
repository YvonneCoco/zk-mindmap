import type { BasesEntry, TFile } from 'obsidian';
import type { ZkIdParserOptions } from '../zkParser';

export interface ZkFields {
	id: string;
	title: string;
	dateCreated: string | number | null;
}

export interface ZkEntry extends ZkFields {
	key: string;
	normalizedId: string;
	rootId: string;
	file: TFile;
	source: BasesEntry;
}

export interface ZkNode {
	key: string;
	id: string;
	normalizedId: string;
	rootId: string;
	parentId: string | null;
	entry: ZkEntry | null;
	virtual: boolean;
	duplicate: boolean;
	isRoot: boolean;
}

export interface ZkTree {
	rootId: string;
	entries: ZkEntry[];
	rootKeys: string[];
	noteCount: number;
}

/** One visible mind-map node. Real files with an equivalent normalized ID share a group. */
export interface ZkDisplayNode {
	key: string;
	id: string;
	normalizedId: string;
	rootId: string;
	parentId: string | null;
	entries: ZkEntry[];
	virtualNode: ZkNode | null;
	virtual: boolean;
	duplicate: boolean;
	isRoot: boolean;
}

export interface TreeIndex {
	options: ZkIdParserOptions;
	entries: ZkEntry[];
	nodes: Map<string, ZkNode>;
	nodesById: Map<string, string[]>;
	childrenByParent: Map<string, string[]>;
	displayNodes: Map<string, ZkDisplayNode>;
	displayKeyById: Map<string, string>;
	displayChildrenByParent: Map<string, string[]>;
	displayRootKeys: string[];
	trees: Map<string, ZkTree>;
	rootKeys: string[];
}

export interface ZkRenderNode {
	node: ZkDisplayNode;
	children: ZkRenderNode[];
}
