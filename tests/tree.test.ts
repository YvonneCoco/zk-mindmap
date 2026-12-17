import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { collectZkEntries, readZkFields } from '../src/tree/entries';
import { getNodeChildren, getNoteCount } from '../src/tree/treeIndex';
import { buildRenderForest } from '../src/tree/renderTree';
import { createOverviewRows } from '../src/overview/overviewRows';
import { makeFixture, settings } from './support/fixtures';

test('configured fields are safely read and duplicate groups do not duplicate files', () => {
	const config = { ...settings, zkIdField: 'code', zkTitleField: 'title', dateCreatedField: 'created' };
	const fixture = makeFixture([
		{ path: 'a.md', fm: { code: ' H/3a ', title: ' ', created: 202609151200 } },
		{ path: 'b.md', fm: { code: 42 } }, { path: 'c.md', fm: { code: ['X'] } },
		{ path: 'd.md', fm: { code: '  ' } }, { path: 'e.md' },
	], config);
	fixture.data.groupedData.push({ entries: [fixture.entries[0]!, fixture.entries[1]!] });
	const entries = collectZkEntries(fixture.data, fixture.metadata, config);
	assert.equal(entries.length, 1);
	assert.equal(entries[0]?.id, 'H/3a');
	assert.equal(entries[0]?.title, 'a');
	assert.equal(entries[0]?.dateCreated, 202609151200);
	assert.equal(entries[0]?.file, fixture.files[0]);
	assert.equal(fixture.reads.filter(path => path === 'a.md').length, 1);
	assert.equal(fixture.reads.filter(path => path === 'b.md').length, 1);
	assert.deepEqual(readZkFields(null, 'fallback', config), { id: '', title: 'fallback', dateCreated: null });
	assert.deepEqual(readZkFields({ code: {}, title: 42, created: [] }, 'fallback', config), { id: '', title: 'fallback', dateCreated: null });
});

test('H/3a connects to real H/3; a missing chain reaches the root only', () => {
	const index = makeFixture([
		{ path: 'child.md', fm: { zettelkasten: 'H/3a' } },
		{ path: 'parent.md', fm: { zettelkasten: 'H/3' } },
		{ path: 'deep.md', fm: { zettelkasten: 'G250/1/1a' } },
	]).index();
	assert.deepEqual(getNodeChildren(index, 'file:parent.md'), ['file:child.md']);
	assert.deepEqual(getNodeChildren(index, 'virtual:H'), ['file:parent.md']);
	assert.ok(index.nodes.has('virtual:G250/1/1'));
	assert.ok(index.nodes.has('virtual:G250/1'));
	assert.ok(index.nodes.has('virtual:G250'));
	assert.equal(index.nodes.has('virtual:G'), false);
	assert.equal(index.nodes.has('virtual:H3'), false);
});

test('mixed-delimiter children both attach to the real parent regardless of input order', () => {
	const rows = [
		{ path: 'a.md', fm: { zettelkasten: 'G250.1a' } },
		{ path: 'b.md', fm: { zettelkasten: 'G250/1b' } },
		{ path: 'parent.md', fm: { zettelkasten: 'G250.1' } },
	];
	for (const input of [rows, [...rows].reverse()]) {
		const index = makeFixture(input).index();
		assert.deepEqual(getNodeChildren(index, 'file:parent.md'), ['file:a.md', 'file:b.md']);
		assert.equal(index.nodes.has('virtual:G250/1'), false);
		assert.equal(index.nodes.get('file:parent.md')?.id, 'G250.1');
	}
});

test('Mindmap sorts only top-level roots by root-natural order', () => {
	const index = makeFixture([
		...['J10GAME', 'TKH2', 'HLNG', 'TKNUCL', 'JFASHION'].map(id => ({ path: `${id}.md`, fm: { zettelkasten: id } })),
		{ path: 'b.md', fm: { zettelkasten: 'HLNG/2b' } },
		{ path: 'aa.md', fm: { zettelkasten: 'HLNG/2aa' } },
	]).index();
	const ids = (keys: string[]) => keys.map(key => index.displayNodes.get(key)?.normalizedId);
	assert.deepEqual(ids(index.displayRootKeys), ['HLNG', 'J10GAME', 'JFASHION', 'TKH2', 'TKNUCL']);
	const hlng = index.displayKeyById.get('HLNG')!;
	assert.deepEqual(ids(index.displayChildrenByParent.get('HLNG') ?? []), ['HLNG/2']);
	assert.deepEqual(ids(index.displayChildrenByParent.get('HLNG/2') ?? []), ['HLNG/2b', 'HLNG/2aa']);
	assert.equal(index.displayRootKeys[0], hlng);
});

test('equivalent duplicate IDs share one display branch without affecting file counts', () => {
	const index = makeFixture([
		{ path: 'p1.md', fm: { zettelkasten: 'G250/1' } },
		{ path: 'p2.md', fm: { zettelkasten: 'G250.1' } },
		{ path: 'c1.md', fm: { zettelkasten: 'G250/1a' } },
		{ path: 'c2.md', fm: { zettelkasten: 'G250.1a' } },
		{ path: 'other.md', fm: { zettelkasten: 'G2501' } },
	]).index();
	for (const key of ['file:p1.md', 'file:p2.md']) {
		assert.equal(index.nodes.get(key)?.duplicate, true);
		assert.deepEqual(getNodeChildren(index, key), ['file:c1.md', 'file:c2.md']);
	}
	const parentGroup = index.displayNodes.get(index.displayKeyById.get('G250/1')!)!;
	const childGroup = index.displayNodes.get(index.displayKeyById.get('G250/1a')!)!;
	assert.deepEqual(parentGroup.entries.map(entry => entry.file.path), ['p1.md', 'p2.md']);
	assert.deepEqual(childGroup.entries.map(entry => entry.file.path), ['c1.md', 'c2.md']);
	const forest = buildRenderForest(index, null, 999, -1);
	const root = forest.find(item => item.node.normalizedId === 'G250')!;
	assert.equal(root.children.length, 1);
	assert.equal(root.children[0]?.node.normalizedId, 'G250/1');
	assert.equal(root.children[0]?.children.length, 1);
	assert.equal(root.children[0]?.children[0]?.node.normalizedId, 'G250/1a');
	assert.equal(getNoteCount(index), 5);
	assert.equal(getNoteCount(index, 'file:c2.md'), 4);
	assert.equal(createOverviewRows(index, [], settings.dateFormat).find(row => row.zkId === 'G250')?.notesNum, 4);
});

test('Focus keeps boundary peers and path siblings while B only clips focus descendants', () => {
	const index = makeFixture([
		{ path: 'root.md', fm: { zettelkasten: 'H' } },
		{ path: 'one.md', fm: { zettelkasten: 'H/1' } },
		{ path: 'parent.md', fm: { zettelkasten: 'H/2' } },
		{ path: 'focus.md', fm: { zettelkasten: 'H/2/1' } },
		{ path: 'focus-child.md', fm: { zettelkasten: 'H/2/1/1' } },
		{ path: 'focus-grandchild.md', fm: { zettelkasten: 'H/2/1/1a' } },
		{ path: 'path-sibling.md', fm: { zettelkasten: 'H/2/2' } },
		{ path: 'sibling-child.md', fm: { zettelkasten: 'H/2/2a' } },
	]).index();
	const ids = (nodes: ReturnType<typeof buildRenderForest>) => nodes.map(node => node.node.normalizedId);
	const a0b0 = buildRenderForest(index, 'file:focus.md', 0, 0);
	assert.deepEqual(ids(a0b0), ['H/2/1', 'H/2/2']);
	assert.equal(a0b0[0]?.children.length, 0);
	assert.deepEqual(ids(a0b0[1]!.children), ['H/2/2a']);
	const a1b1 = buildRenderForest(index, 'file:focus.md', 1, 1);
	assert.deepEqual(ids(a1b1), ['H/1', 'H/2']);
	const focus = a1b1[1]!.children.find(node => node.node.normalizedId === 'H/2/1')!;
	assert.deepEqual(ids(focus.children), ['H/2/1/1']);
	assert.equal(focus.children[0]?.children.length, 0);
	const pathSibling = a1b1[1]!.children.find(node => node.node.normalizedId === 'H/2/2')!;
	assert.deepEqual(ids(pathSibling.children), ['H/2/2a']);
	const max = buildRenderForest(index, 'file:focus.md', 999, -1);
	assert.deepEqual(ids(max), ['H']);
	assert.equal(max[0]?.children.length, 2);
});

test('focus backward levels include sibling branches at the focus depth', () => {
	const index = makeFixture(['A', 'A/1', 'A/2', 'A/1a', 'A/1b', 'A/2a'].map((id, i) => ({ path: `${i}.md`, fm: { zettelkasten: id } }))).index();
	const collect = (nodes: ReturnType<typeof buildRenderForest>): string[] => nodes.flatMap(node => [node.node.normalizedId, ...collect(node.children)]);
	const one = collect(buildRenderForest(index, 'file:3.md', 1, 0));
	for (const id of ['A/1', 'A/1a', 'A/1b']) assert.ok(one.includes(id), id);
	const two = collect(buildRenderForest(index, 'file:3.md', 2, 0));
	for (const id of ['A', 'A/1', 'A/2', 'A/1a', 'A/1b', 'A/2a']) assert.ok(two.includes(id), id);
});

test('filtered-out ancestors stay virtual, root tokens never cross trees', () => {
	const fixture = makeFixture([
		{ path: 'a.md', fm: { zettelkasten: 'B9/1' } },
		{ path: 'b.md', fm: { zettelkasten: 'B9b', tags: ['ZK'] } },
		{ path: 'c.md', fm: { zettelkasten: 'J2ab1' } },
		{ path: 'd.md', fm: { zettelkasten: 'G2501' } },
	]);
	const index = fixture.index();
	assert.equal(index.trees.size, 4);
	assert.equal(index.nodes.get('file:c.md')?.parentId, null);
	assert.ok(index.nodes.get('virtual:B9')?.virtual);
	assert.deepEqual(fixture.reads.sort(), ['a.md', 'b.md', 'c.md', 'd.md']);
});

test('Overview uses each real root source, virtual roots, and the same file counts as Focus', () => {
	const fixture = makeFixture([
		{ path: 'root1.md', fm: { zettelkasten: 'H', label: 'first', dateCreated: 202609151200 } },
		{ path: 'root2.md', fm: { zettelkasten: 'H', label: 'second', dateCreated: 202609141200 } },
		{ path: 'child.md', fm: { zettelkasten: 'H/3', dateCreated: 202609131200 } },
		{ path: 'orphan.md', fm: { zettelkasten: 'X/1' } },
	]);
	const index = fixture.index();
	const rows = createOverviewRows(index, ['note.label'], settings.dateFormat);
	assert.equal(index.trees.size, 2);
	assert.equal(rows.length, 3);
	assert.deepEqual(rows.filter(row => row.zkId === 'H').map(row => row.baseProperties.get('note.label')), ['first', 'second']);
	for (const row of rows.filter(row => row.zkId === 'H')) {
		assert.equal(row.notesNum, getNoteCount(index, 'file:child.md'));
		assert.equal(row.dateCreated, '2026-09-13');
	}
	assert.equal(rows.find(row => row.zkId === 'X')?.baseProperties.get('note.label'), '—');
});

test('empty input and repeated separators terminate without a cycle', () => {
	assert.deepEqual(buildRenderForest(makeFixture([]).index(), null, 999, -1), []);
	for (const id of ['X///1a', 'X/a/b', 'X/', '/1', 'X/1/1/1a']) {
		const index = makeFixture([{ path: 'a.md', fm: { zettelkasten: id } }]).index();
		assert.doesNotThrow(() => buildRenderForest(index, 'file:a.md', 999, -1));
		for (const node of index.nodes.values()) assert.notEqual(node.normalizedId, node.parentId);
	}
});
