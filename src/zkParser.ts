export interface ZkIdParserOptions {
	delimiters?: string | string[];
}

const TOKEN_PATTERN = /[a-zA-Z]+|\d+/g;

export function parseDelimiters(value: string | string[] | undefined): string[] {
	const values = Array.isArray(value) ? value : (value ?? '/').split(',');
	const delimiters = values.map(item => item.trim()).filter(Boolean);
	return delimiters.length > 0 ? [...new Set(delimiters)] : ['/'];
}

function delimiterPattern(options?: ZkIdParserOptions): RegExp {
	const escaped = parseDelimiters(options?.delimiters)
		.sort((a, b) => b.length - a.length)
		.map(delimiter => delimiter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
	return new RegExp(escaped.join('|'), 'g');
}

function outputDelimiter(options?: ZkIdParserOptions): string {
	return parseDelimiters(options?.delimiters)[0] ?? '/';
}

/** Split an ID by configured delimiters, then by alpha/numeric token boundaries. */
export function splitZkId(id: string, options?: ZkIdParserOptions): string[][] {
	if (!id) return [];
	return id.split(delimiterPattern(options)).map(segment => segment.match(TOKEN_PATTERN) ?? []);
}

export function tokenize(id: string, options?: ZkIdParserOptions): string[] {
	return splitZkId(id, options).flat();
}

export function joinTokens(tokens: string[], options?: ZkIdParserOptions): string {
	if (tokens.length === 0) return '';
	const delimiter = outputDelimiter(options);
	let result = tokens[0] ?? '';
	for (let index = 1; index < tokens.length; index++) {
		const previous = tokens[index - 1] ?? '';
		const current = tokens[index] ?? '';
		result += /^\d+$/.test(previous) && /^\d+$/.test(current) ? delimiter : '';
		result += current;
	}
	return result;
}

export function getParentId(id: string, options?: ZkIdParserOptions): string | null {
	const tokens = tokenize(id, options);
	if (tokens.length <= 1) return null;
	return joinTokens(tokens.slice(0, -1), options);
}

/** The tree root is the complete substring before the first configured delimiter. */
export function getTreeRootId(id: string, options?: ZkIdParserOptions): string {
	if (!id) return '';
	const delimiters = parseDelimiters(options?.delimiters);
	let boundary = id.length;
	for (const delimiter of delimiters) {
		const index = id.indexOf(delimiter);
		if (index >= 0) boundary = Math.min(boundary, index);
	}
	return id.slice(0, boundary).trim();
}

/** Root-aware IDs keep the first delimiter even between a letter and a number. */
function treeParts(id: string, options?: ZkIdParserOptions): { root: string; tokens: string[] } {
	const segments = id.trim().split(delimiterPattern(options));
	return {
		root: (segments[0] ?? '').trim(),
		tokens: segments.slice(1).flatMap(segment => segment.match(TOKEN_PATTERN) ?? []),
	};
}

function joinTreeId(root: string, tokens: string[], options?: ZkIdParserOptions): string {
	if (tokens.length === 0) return root;
	const delimiter = outputDelimiter(options);
	let suffix = tokens[0] ?? '';
	for (let i = 1; i < tokens.length; i++) {
		const previous = tokens[i - 1] ?? '';
		const current = tokens[i] ?? '';
		// Keep same-type boundaries so a/b cannot collapse to the different token ab.
		if (/^\d+$/.test(previous) === /^\d+$/.test(current)) suffix += delimiter;
		suffix += current;
	}
	return root + delimiter + suffix;
}

export function normalizeZkId(id: string, options?: ZkIdParserOptions): string {
	const { root, tokens } = treeParts(id, options);
	return joinTreeId(root, tokens, options);
}

/** Unlike token-level getParentId, this never crosses a tree's root boundary. */
export function getTreeParentId(id: string, options?: ZkIdParserOptions): string | null {
	const { root, tokens } = treeParts(id, options);
	return tokens.length === 0 ? null : joinTreeId(root, tokens.slice(0, -1), options);
}

/** @deprecated Root detection now uses getTreeRootId instead of frontmatter tags. */
export function hasZkTag(tags: unknown): boolean {
	const values = Array.isArray(tags) ? tags : [tags];
	return values.some(value => value === 'ZK' || value === '#ZK');
}

export function getDepth(id: string, options?: ZkIdParserOptions): number {
	return tokenize(id, options).length;
}

export function isDescendant(childId: string, parentId: string, options?: ZkIdParserOptions): boolean {
	if (!isSameTree(childId, parentId, options)) return false;
	const childTokens = treeParts(childId, options).tokens;
	const parentTokens = treeParts(parentId, options).tokens;
	return childTokens.length > parentTokens.length
		&& parentTokens.every((token, index) => childTokens[index] === token);
}

export function isSameTree(idA: string, idB: string, options?: ZkIdParserOptions): boolean {
	const rootA = getTreeRootId(idA, options);
	return rootA !== '' && rootA === getTreeRootId(idB, options);
}

export function commonAncestorId(ids: string[], options?: ZkIdParserOptions): string {
	if (ids.length === 0) return '';
	const tokenLists = ids.map(id => tokenize(id, options));
	const first = tokenLists[0] ?? [];
	const shared: string[] = [];
	for (let index = 0; index < first.length; index++) {
		const token = first[index];
		if (token === undefined || !tokenLists.every(tokens => tokens[index] === token)) break;
		shared.push(token);
	}
	return joinTokens(shared, options);
}

function alphaToNumber(token: string): number {
	return token.toLowerCase().split('').reduce((value, char) => value * 26 + char.charCodeAt(0) - 96, 0);
}

function numberToAlpha(value: number): string | null {
	if (!Number.isSafeInteger(value) || value <= 0) return null;
	let remaining = value;
	let result = '';
	while (remaining > 0) {
		remaining -= 1;
		result = String.fromCharCode(97 + (remaining % 26)) + result;
		remaining = Math.floor(remaining / 26);
	}
	return result;
}

export function getSiblingId(id: string, delta: -1 | 1, options?: ZkIdParserOptions): string | null {
	const parts = treeParts(id, options);
	const hasTreeSuffix = parts.tokens.length > 0;
	const tokens = hasTreeSuffix ? parts.tokens : tokenize(id, options);
	const last = tokens.at(-1);
	if (!last) return null;
	if (/^\d+$/.test(last)) {
		const value = Number(last) + delta;
		if (!Number.isSafeInteger(value) || value <= 0) return null;
		tokens[tokens.length - 1] = String(value);
	} else {
		const value = alphaToNumber(last) + delta;
		const next = numberToAlpha(value);
		if (!next) return null;
		tokens[tokens.length - 1] = last === last.toUpperCase() ? next.toUpperCase() : next;
	}
	return hasTreeSuffix ? joinTreeId(parts.root, tokens, options) : joinTokens(tokens, options);
}

export function compareZkId(a: string, b: string, options?: ZkIdParserOptions): number {
	const left = tokenize(a, options);
	const right = tokenize(b, options);
	const length = Math.min(left.length, right.length);
	for (let index = 0; index < length; index++) {
		const leftToken = left[index] ?? '';
		const rightToken = right[index] ?? '';
		const leftIsNumber = /^\d+$/.test(leftToken);
		const rightIsNumber = /^\d+$/.test(rightToken);
		if (leftIsNumber && rightIsNumber) {
			const aNumber = leftToken.replace(/^0+/, '') || '0';
			const bNumber = rightToken.replace(/^0+/, '') || '0';
			const difference = aNumber.length - bNumber.length || aNumber.localeCompare(bNumber);
			if (difference !== 0) return difference;
		} else if (!leftIsNumber && !rightIsNumber) {
			const difference = leftToken.length - rightToken.length || leftToken.toLowerCase().localeCompare(rightToken.toLowerCase());
			if (difference !== 0) return difference;
		} else {
			return leftIsNumber ? 1 : -1;
		}
	}
	return left.length - right.length;
}

/** Natural ordering for complete tree roots; tree-internal IDs keep compareZkId semantics. */
export function compareZkRootId(a: string, b: string, options?: ZkIdParserOptions): number {
	const leftRoot = getTreeRootId(a, options);
	const rightRoot = getTreeRootId(b, options);
	const left = tokenize(leftRoot, options);
	const right = tokenize(rightRoot, options);
	const length = Math.min(left.length, right.length);
	for (let index = 0; index < length; index++) {
		const leftToken = left[index] ?? '';
		const rightToken = right[index] ?? '';
		const leftIsNumber = /^\d+$/.test(leftToken);
		const rightIsNumber = /^\d+$/.test(rightToken);
		if (leftIsNumber && rightIsNumber) {
			const aNumber = leftToken.replace(/^0+/, '') || '0';
			const bNumber = rightToken.replace(/^0+/, '') || '0';
			const difference = aNumber.length - bNumber.length || aNumber.localeCompare(bNumber);
			if (difference !== 0) return difference;
		} else if (!leftIsNumber && !rightIsNumber) {
			const difference = leftToken.localeCompare(rightToken, undefined, { sensitivity: 'base' });
			if (difference !== 0) return difference;
		} else {
			return leftIsNumber ? -1 : 1;
		}
	}
	return left.length - right.length
		|| leftRoot.localeCompare(rightRoot, undefined, { sensitivity: 'base' })
		|| leftRoot.localeCompare(rightRoot);
}
