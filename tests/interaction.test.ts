import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Transformer } from 'markmap-lib';
import { searchNodes, getSearchLabel } from '../src/ui/nodeSearch';
import { renderForestMarkdown, nodeKeyFromContent, groupKeyFromContent, getDisplayNodeColor, getNodeColor, getNodeLabel, getNodeTooltip } from '../src/ui/nodePresentation';
import { createNodeClickHandler } from '../src/ui/nodeClicks';
import { MindmapState } from '../src/ui/mindmapState';
import { buildRenderForest } from '../src/tree/renderTree';
import { makeFixture, settings } from './support/fixtures';

const duplicateFixture = () => makeFixture([
	{ path: 'one/same.md', fm: { zettelkasten: 'H/3', zettelkastenTitle: 'First title' } },
	{ path: 'two/same.md', fm: { zettelkasten: 'H.3', zettelkastenTitle: 'Second title' } },
	{ path: 'child.md', fm: { zettelkasten: 'H/3a' } },
]);

test('search keeps every duplicate file searchable with an unambiguous label', () => {
	const index = duplicateFixture().index();
	assert.deepEqual(searchNodes(index, 'same').map(node => node.key), ['file:one/same.md', 'file:two/same.md']);
	assert.equal(searchNodes(index, 'second')[0]?.key, 'file:two/same.md');
	assert.match(getSearchLabel(searchNodes(index, 'second')[0]!), /two\/same\.md/);
	const many = makeFixture(Array.from({ length: 30 }, (_, i) => ({ path: `${i}.md`, fm: { zettelkasten: `H/${30 - i}` } }))).index();
	assert.equal(searchNodes(many, 'H/').length, 20);
	assert.equal(searchNodes(many, 'H/')[0]?.id, 'H/1');
});

test('real Markmap transformation groups duplicates but preserves each encoded file identity', () => {
	const index = duplicateFixture().index();
	const selected = 'file:two/same.md';
	const md = renderForestMarkdown(buildRenderForest(index, selected, 999, 1), ['zkId'], selected);
	const root = new Transformer().transform(md).root;
	const contents: string[] = [];
	const visit = (node: typeof root) => { contents.push(node.content); node.children?.forEach(visit); };
	visit(root);
	const group = contents.find(content => content.includes(encodeURIComponent('file:one/same.md')))!;
	assert.ok(group);
	assert.match(group, new RegExp(encodeURIComponent(selected)));
	assert.match(group, /one\/same\.md/);
	assert.match(group, /two\/same\.md/);
	assert.match(group, /zk-focus-label/);
	assert.equal(groupKeyFromContent(group), index.displayKeyById.get('H/3'));
	assert.equal(contents.filter(content => groupKeyFromContent(content) === index.displayKeyById.get('H/3a')).length, 1);
	assert.equal(getDisplayNodeColor(index.displayNodes.get(index.displayKeyById.get('H/3')!), selected, settings), settings.colorSelected);
	assert.equal(getNodeColor(index.nodes.get('file:one/same.md'), selected, settings), settings.colorError);
	assert.equal(getNodeColor(index.nodes.get(selected), selected, settings), settings.colorSelected);
	assert.equal(getNodeTooltip(index.nodes.get(selected)!, ['zkTitle']), 'Second title');
});

test('pending toolbar changes do not alter applied display state until Refresh', () => {
	const state = new MindmapState(999, 3);
	state.select('file:a.md', 1, 0);
	assert.equal(state.applied.focusKey, null);
	assert.equal(state.applied.before, 999);
	assert.equal(state.applied.after, 3);
	assert.equal(state.pending.focusKey, 'file:a.md');
	assert.equal(state.pending.before, 1);
	assert.equal(state.pending.after, 0);
	state.setAfter(2);
	assert.equal(state.applied.after, 3);
	state.apply();
	assert.equal(state.applied.focusKey, 'file:a.md');
	assert.equal(state.applied.before, 1);
	assert.equal(state.applied.after, 2);
	state.clearPendingFocus();
	assert.equal(state.applied.focusKey, 'file:a.md');
	state.fullTree();
	assert.equal(state.applied.focusKey, null);
});

test('file keys survive quotes and markdown in a filename without injecting label markup', () => {
	const path = 'a/quote " [link] & <img>.md';
	const index = makeFixture([{ path, fm: { zettelkasten: 'H/1', zettelkastenTitle: '<img src=x onerror=alert(1)>' } }]).index();
	const md = renderForestMarkdown(buildRenderForest(index, null, 999, -1), ['zkTitle'], null);
	assert.doesNotMatch(md, /<img/);
	assert.match(md, /&#60;img/);
	const match = md.split('\n').find(line => line.includes(encodeURIComponent(`file:${path}`)))!;
	assert.equal(nodeKeyFromContent(match), `file:${path}`);
});

test('one, two and three-field labels keep the documented layout and title fallback', () => {
	const index = makeFixture([{ path: 'folder/note.md', fm: { zettelkasten: 'H/1', zettelkastenTitle: '' } }]).index();
	const node = index.nodes.get('file:folder/note.md')!;
	assert.equal(getNodeLabel(node, ['zkId']), 'H/1');
	assert.equal(getNodeLabel(node, ['zkTitle']), 'note');
	assert.equal(getNodeLabel(node, ['zkTitle', 'zkId']), 'H/1　note');
	assert.equal(getNodeLabel(node, ['fileName', 'zkTitle']), 'note　note');
	assert.equal(getNodeLabel(node, ['zkTitle', 'fileName', 'zkId']), 'H/1　note\nnote');
	assert.equal(getNodeTooltip(node, []), '');
});

test('display colors follow selected, error, virtual, root and normal priority', () => {
	const duplicate = duplicateFixture().index();
	const duplicateGroup = duplicate.displayNodes.get(duplicate.displayKeyById.get('H/3')!)!;
	const virtualRoot = duplicate.displayNodes.get(duplicate.displayKeyById.get('H')!)!;
	const normalChild = duplicate.displayNodes.get(duplicate.displayKeyById.get('H/3a')!)!;
	assert.equal(getDisplayNodeColor(duplicateGroup, 'file:two/same.md', settings), settings.colorSelected);
	assert.equal(getDisplayNodeColor(duplicateGroup, null, settings), settings.colorError);
	assert.equal(getDisplayNodeColor(virtualRoot, null, settings), settings.colorVirtual);
	assert.equal(getDisplayNodeColor(normalChild, null, settings), settings.colorNormal);
	const rootIndex = makeFixture([{ path: 'root.md', fm: { zettelkasten: 'R' } }]).index();
	assert.equal(getDisplayNodeColor(rootIndex.displayNodes.get(rootIndex.displayKeyById.get('R')!), null, settings), settings.colorRoot);
});

test('clicks distinguish duplicate files and open exactly the double-clicked file', async () => {
	const index = duplicateFixture().index();
	const first = index.nodes.get('file:one/same.md')!;
	const second = index.nodes.get('file:two/same.md')!;
	const previews: string[] = [], opened: string[] = [];
	const clicks = createNodeClickHandler(node => previews.push(node.entry!.file.path), node => opened.push(node.entry!.file.path), 5);
	clicks.click(first);
	clicks.click(second);
	await new Promise(resolve => setTimeout(resolve, 15));
	assert.deepEqual(previews, ['two/same.md']);
	assert.deepEqual(opened, []);
	clicks.click(second);
	clicks.click(second);
	assert.deepEqual(opened, ['two/same.md']);
	clicks.click(first);
	clicks.cancel();
	await new Promise(resolve => setTimeout(resolve, 15));
	assert.deepEqual(previews, ['two/same.md']);
});
