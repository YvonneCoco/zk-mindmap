import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { tokenize, joinTokens, getParentId, getTreeParentId, normalizeZkId, getSiblingId, getTreeRootId, isSameTree, isDescendant, compareZkId, compareZkRootId } from '../src/zkParser';

const options = { delimiters: '/,.,-' };

test('token-level parent is distinct from a tree parent', () => {
	assert.deepEqual(tokenize('G250/1/1a'), ['G', '250', '1', '1', 'a']);
	assert.equal(joinTokens(['G', '250', '1', '1', 'a', 'b']), 'G250/1/1ab');
	assert.equal(getParentId('J2ab1'), 'J2ab');
	assert.equal(getTreeParentId('J2ab1'), null);
	assert.equal(getParentId('G250'), 'G');
	assert.equal(getTreeParentId('G250'), null);
});

test('tree parent preserves the root separator and stops at the complete root', () => {
	for (const [id, parent] of [
		['H/3a', 'H/3'], ['H/3', 'H'], ['G250/1/1a', 'G250/1/1'],
		['G250/1/1', 'G250/1'], ['G250/1', 'G250'], ['B9/b', 'B9'],
	] as const) assert.equal(getTreeParentId(id), parent);
	assert.equal(getTreeParentId('H'), null);
});

test('configured mixed and regex-special delimiters share canonical IDs', () => {
	assert.equal(normalizeZkId(' G250.1a ', options), 'G250/1a');
	assert.equal(getTreeParentId('G250.1a', options), 'G250/1');
	assert.equal(getTreeParentId('G250/1b', options), 'G250/1');
	assert.equal(normalizeZkId('G250-1.2a', options), 'G250/1/2a');
	assert.equal(getTreeParentId('H::3a', { delimiters: '::,|' }), 'H::3');
	assert.equal(normalizeZkId('H|3a', { delimiters: '::,|' }), 'H::3a');
	assert.equal(normalizeZkId('G250.1', { delimiters: '.,/' }), 'G250.1');
});

test('normalization is idempotent and preserves same-type token boundaries', () => {
	for (const id of ['H/3a', 'G250.1a', 'X/a/b', 'X/1/2', 'H', 'J2ab1']) {
		assert.equal(normalizeZkId(normalizeZkId(id, options), options), normalizeZkId(id, options));
	}
	assert.equal(getTreeParentId('X/a/b'), 'X/a');
	assert.notEqual(normalizeZkId('X/a/b'), normalizeZkId('X/ab'));
});

test('tree boundaries are exact, independent of token prefixes', () => {
	for (const [a, b, same] of [
		['G250', 'G250/1', true], ['G250.1', 'G250/1b', true], ['B9/b', 'B9/1', true],
		['B9b', 'B9/1', false], ['G250/1', 'G2501', false], ['J6', 'J4a', false], ['', '', false],
	] as const) assert.equal(isSameTree(a, b, options), same);
	assert.equal(getTreeRootId('G250.1/2', options), 'G250');
	assert.equal(isDescendant('G2501', 'G250'), false);
	assert.equal(isDescendant('H/3a', 'H/3'), true);
});

test('siblings support numeric and bijective alphabetic progression within a tree', () => {
	for (const [id, delta, expected] of [
		['G250/1a2', -1, 'G250/1a1'], ['G250/1a2', 1, 'G250/1a3'],
		['G250/1a2aa', -1, 'G250/1a2z'], ['G250/1a2aa', 1, 'G250/1a2ab'],
		['G250/1', -1, null], ['G250/1a', -1, null], ['H/3a', 1, 'H/3b'],
		['H.3z', 1, 'H/3aa'], ['H/3Z', 1, 'H/3AA'],
	] as const) assert.equal(getSiblingId(id, delta, options), expected);
});

test('natural order includes multi-letter tokens, numeric tokens and very large numbers', () => {
	const expected = ['J1', 'J2', 'J2a', 'J2b', 'J2aa', 'J2/1', 'J10'];
	assert.deepEqual([...expected].reverse().sort(compareZkId), expected);
	assert.ok(compareZkId('J6', 'J10') < 0);
	assert.ok(compareZkId('X/9007199254740992', 'X/9007199254740993') < 0);
	assert.equal(compareZkId('H.3a', 'H/3a', options), 0);
});

test('tree roots use dictionary-natural order without changing descendant ID order', () => {
	const roots = ['J10GAME', 'TKH2', 'HLNG', 'TKNUCL', 'JFASHION'];
	assert.deepEqual(roots.sort(compareZkRootId), ['HLNG', 'J10GAME', 'JFASHION', 'TKH2', 'TKNUCL']);
	assert.ok(compareZkRootId('J2', 'J10') < 0);
	const descendants = ['J/2aa', 'J/2b', 'J/2a'];
	assert.deepEqual(descendants.sort(compareZkId), ['J/2a', 'J/2b', 'J/2aa']);
});
