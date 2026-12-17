import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { BasesQueryResult } from 'obsidian';
import { SettingsChanges } from '../src/ui/settingsChanges';
import type ZkMindMapPlugin from '../src/main';
import { ZkMindMapView } from '../src/zkMindMapView';
import { ZkOverviewView } from '../src/overview/overviewView';
import { TestElement, installTestDocument } from './support/dom';
import { setHost } from './support/obsidian';
import { instances, latestRender } from './support/markmap';
import { makeFixture, settings } from './support/fixtures';

test('both real view classes consume the same filtered entries; search, card and double-click target the selected duplicate', async () => {
	const restore = installTestDocument();
	const fixture = makeFixture([
		{ path: 'first.md', fm: { zettelkasten: 'H/3', zettelkastenTitle: 'First' } },
		{ path: 'second.md', fm: { zettelkasten: 'H.3', zettelkastenTitle: 'Second' } },
		{ path: 'child.md', fm: { zettelkasten: 'H/3a' } },
		{ path: 'other.md', fm: { zettelkasten: 'H3' } },
		{ path: 'invalid.md', fm: { zettelkasten: 123 } },
	]);
	const reads: string[] = [], opens: string[] = [];
	setHost({
		metadataCache: { ...fixture.metadata, resolvedLinks: {} },
		workspace: { on: () => ({ off() {} }), openLinkText: (path: string) => opens.push(path) },
		vault: { read: async (file: { path: string }) => { reads.push(file.path); return `Body of ${file.path}`; } },
	});
	const plugin = { settings, settingsChanges: new SettingsChanges() } as ZkMindMapPlugin;
	const mindRoot = new TestElement(), overviewRoot = new TestElement();
	const view = new ZkMindMapView(undefined as never, mindRoot as unknown as HTMLElement, plugin);
	const overview = new ZkOverviewView(undefined as never, overviewRoot as unknown as HTMLElement, plugin);
	const data = { ...fixture.data, properties: [] } as unknown as BasesQueryResult;
	view.data = data;
	overview.data = data;
	try {
		view.load(); overview.load();
		view.onDataUpdated();
		overview.onDataUpdated();
		assert.equal(mindRoot.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent, '4 notes');
		assert.equal(latestRender.options.initialExpandLevel, settings.defaultLayer + 1);
		const countCells = overviewRoot.find(el => el.tag === 'tbody')!.children.map(row => row.children[2]?.textContent);
		assert.deepEqual(countCells, ['3', '1']);
		const input = mindRoot.find(el => el.classes.has('zk-search-input'))!;
		input.value = 'Second';
		input.emit('input');
		mindRoot.find(el => el.classes.has('zk-search-item'))!.emit('mousedown');
		assert.equal(input.value, 'H.3　second.md');
		assert.equal(mindRoot.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent, '4 notes');
		view.onDataUpdated();
		assert.equal(mindRoot.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent, '4 notes');
		const map = instances.at(-1)!;
		mindRoot.find(el => el.classes.has('zk-refresh-btn'))!.emit('click', { detail: 1 });
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.equal(mindRoot.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent, 'Focus: H · 3 notes');
		assert.equal(instances.at(-1), map);
		const contents: string[] = [];
		const visit = (node: typeof map.state.data) => { if (!node) return; contents.push(node.content); node.children?.forEach(visit); };
		visit(map.state.data);
		const selected = contents.find(content => content.includes(encodeURIComponent('file:second.md')))!;
		assert.match(selected, /zk-focus-label/);
		assert.equal(latestRender.options.color({ content: selected }), settings.colorSelected);
		const svg = mindRoot.find(el => el.tag === 'svg')!;
		const groupOnly = svg.createEl('foreignObject', { cls: 'markmap-foreign' }).createEl('span', { attr: { 'data-zkgroup': encodeURIComponent('group:H/3') } });
		svg.emit('click', { target: groupOnly });
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.deepEqual(reads, []);
		const label = svg.createEl('foreignObject', { cls: 'markmap-foreign' }).createEl('span', { attr: { 'data-zkkey': encodeURIComponent('file:second.md') } });
		svg.emit('click', { target: label });
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.deepEqual(reads, ['second.md']);
		assert.equal(mindRoot.find(el => el.classes.has('zk-card-title'))?.textContent, 'Second');
		assert.equal(mindRoot.find(el => el.classes.has('zk-card-id'))?.textContent, 'H.3');
		assert.equal(mindRoot.find(el => el.classes.has('zk-card-file-name'))?.textContent, 'second');
		mindRoot.find(el => el.textContent === '↗')!.emit('click');
		assert.deepEqual(opens, ['second.md']);
		svg.emit('click', { target: label });
		svg.emit('click', { target: label });
		assert.deepEqual(opens, ['second.md', 'second.md']);
		const focusedInput = mindRoot.find(el => el.classes.has('zk-search-input'))!;
		focusedInput.value = 'no match';
		focusedInput.emit('input');
		assert.equal(focusedInput.classes.has('zk-search-nomatch'), true);
		focusedInput.value = '';
		focusedInput.emit('input');
		assert.equal(focusedInput.classes.has('zk-search-nomatch'), false);
		const beforeSlider = mindRoot.find(el => el.classes.has('zk-slider-rtl'))!;
		assert.equal(beforeSlider.disabled, true);
		focusedInput.value = 'First';
		focusedInput.emit('input');
		focusedInput.emit('keydown', { key: 'Enter' });
		assert.equal(focusedInput.value, 'H/3　first.md');
		mindRoot.find(el => el.textContent === 'Full tree')!.emit('click');
		assert.equal(mindRoot.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent, '4 notes');
		assert.equal(mindRoot.find(el => el.classes.has('zk-slider-rtl'))?.disabled, true);
	} finally {
		view.unload(); overview.unload(); restore();
	}
});
