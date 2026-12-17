import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import type { BasesPropertyId, BasesQueryResult } from 'obsidian';
import ZkMindMapPlugin from '../src/main';
import { ZkMindMapView } from '../src/zkMindMapView';
import { parseConfiguredDate, isSupportedDateFormat } from '../src/overview/configuredDate';
import { createOverviewRows } from '../src/overview/overviewRows';
import { sortOverviewRows, ZkOverviewView } from '../src/overview/overviewView';
import { colorToHex, normalizeSettings, parseLayerInput } from '../src/settings';
import { resolveToolbarLayout } from '../src/mindmap/toolbar';
import { CardPreview, partitionPreviewLinks } from '../src/ui/cardPreview';
import { installTestDocument, TestElement, TestResizeObserver } from './support/dom';
import { makeFixture, settings } from './support/fixtures';
import { setHost } from './support/obsidian';

test('configured dates accept seconds and strictly reject invalid calendar and time values', () => {
	assert.equal(parseConfiguredDate(202609151230, 'YYYYMMDDHHmm')?.label, '2026-09-15');
	assert.equal(parseConfiguredDate('2026-09-15 12:30:59', 'YYYY-MM-DD HH:mm:ss')?.label, '2026-09-15');
	for (const value of ['2026-02-29 12:30:00', '2026-01-01 24:00:00', '2026-01-01 12:60:00', '2026-01-01 12:30:60']) {
		assert.equal(parseConfiguredDate(value, 'YYYY-MM-DD HH:mm:ss'), null);
	}
	assert.equal(parseConfiguredDate('', 'YYYYMMDDHHmm'), null);
	assert.equal(parseConfiguredDate('202609151230', 'YYYYMMDDHHmmss'), null);
	assert.equal(isSupportedDateFormat('YYYY-MM-DD HH:mm:ss'), true);
	assert.equal(isSupportedDateFormat('YYYY-MM-DD hh:mm'), false);
});

test('Overview sorts IDs, numbers, dates and text by type while keeping empty values last', () => {
	const fixture = makeFixture([
		{ path: '中.md', fm: { zettelkasten: 'J10', score: 10, event: new Date('2026-09-20T00:00:00Z'), dateCreated: '202609201200' } },
		{ path: '阿.md', fm: { zettelkasten: 'J6', score: 2, event: new Date('2026-09-10T00:00:00Z'), dateCreated: '202609101200' } },
		{ path: '空.md', fm: { zettelkasten: 'J8', dateCreated: 'invalid' } },
	]);
	const rows = createOverviewRows(fixture.index(), ['note.score', 'note.event'], settings.dateFormat);
	const ids = () => rows.map(row => row.zkId);
	sortOverviewRows(rows, 'zkId', true, settings);
	assert.deepEqual(ids(), ['J6', 'J8', 'J10']);
	sortOverviewRows(rows, 'note.score', true, settings);
	assert.deepEqual(ids(), ['J6', 'J10', 'J8']);
	sortOverviewRows(rows, 'note.score', false, settings);
	assert.deepEqual(ids(), ['J10', 'J6', 'J8']);
	sortOverviewRows(rows, 'note.event', true, settings);
	assert.deepEqual(ids(), ['J6', 'J10', 'J8']);
	sortOverviewRows(rows, 'dateCreated', true, settings);
	assert.deepEqual(ids(), ['J6', 'J10', 'J8']);
	sortOverviewRows(rows, 'fileName', true, settings);
	assert.deepEqual(rows.map(row => row.fileName), ['中', '空', '阿'].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })));
});

test('Overview ZK ID sorting follows tree-root natural order', () => {
	const fixture = makeFixture(['J10GAME', 'TKH2', 'HLNG', 'TKNUCL', 'JFASHION'].map(id => ({
		path: `${id}.md`, fm: { zettelkasten: id },
	})));
	const rows = createOverviewRows(fixture.index(), [], settings.dateFormat);
	sortOverviewRows(rows, 'zkId', true, settings);
	assert.deepEqual(rows.map(row => row.zkId), ['HLNG', 'J10GAME', 'JFASHION', 'TKH2', 'TKNUCL']);
});

test('settings normalization rejects partial numbers and invalid persisted values', () => {
	assert.equal(parseLayerInput('0'), 0);
	assert.equal(parseLayerInput('999'), 999);
	for (const value of ['1.5', '12x', '-1', '1000', '']) assert.equal(parseLayerInput(value), null);
	const normalized = normalizeSettings({
		zkIdField: '  ', delimiters: ' /, ., / ', dateFormat: 'YYYY-MM-DD hh:mm',
		defaultExpandFrom: 1.5, defaultLayer: 1000,
		nodeDisplayFields: [], tooltipFields: [], showInnerLinks: 'yes',
		colorNormal: '',
	});
	assert.equal(normalized.zkIdField, 'zettelkasten');
	assert.equal(normalized.delimiters, '/,.');
	assert.equal(normalized.dateFormat, 'YYYYMMDDHHmm');
	assert.equal(normalized.defaultExpandFrom, 999);
	assert.equal(normalized.defaultLayer, 3);
	assert.deepEqual(normalized.nodeDisplayFields, ['zkId']);
	assert.deepEqual(normalized.tooltipFields, []);
	assert.equal(normalized.showInnerLinks, true);
	assert.equal(normalized.colorNormal, 'var(--text-normal)');
	assert.equal(normalized.toolbarPosition, 'auto');
	assert.equal(normalizeSettings({ toolbarPosition: 'right-bottom' }).toolbarPosition, 'right-bottom');
	assert.equal(normalizeSettings({ toolbarPosition: 'invalid' }).toolbarPosition, 'auto');
	assert.equal(colorToHex('rgb(12, 34, 56)'), '#0c2238');
	assert.equal(colorToHex('rgb(12 34 56 / 1)'), '#0c2238');
	assert.equal(colorToHex('#ABCDEF'), '#abcdef');
});

test('toolbar auto layout moves to the lower left only when the pane is narrow', () => {
	assert.equal(resolveToolbarLayout('auto', 900, 680), 'top');
	assert.equal(resolveToolbarLayout('auto', 600, 680), 'left-bottom');
	assert.equal(resolveToolbarLayout('right-bottom', 900, 680), 'right-bottom');
	assert.equal(resolveToolbarLayout('bottom', 400, 680), 'bottom');
});

test('toolbar responds to pane resize and manual position settings', () => {
	const restore = installTestDocument();
	const fixture = makeFixture([{ path: 'root.md', fm: { zettelkasten: 'H' } }]);
	setHost({ metadataCache: fixture.metadata, workspace: { on: () => ({ off() {} }), openLinkText() {} } });
	const toolbarSettings = { ...settings, toolbarPosition: 'auto' as const };
	const plugin = { settings: toolbarSettings, settingsChanges: { subscribe: () => () => {} } } as unknown as ZkMindMapPlugin;
	const parent = new TestElement();
	let width = 800;
	parent.getBoundingClientRect = () => ({ left: 0, top: 0, width, height: 600 });
	const view = new ZkMindMapView(undefined as never, parent as unknown as HTMLElement, plugin);
	view.data = { ...fixture.data, properties: [] } as unknown as BasesQueryResult;
	try {
		view.load(); view.onDataUpdated();
		const wrap = parent.children[0]!;
		assert.equal(wrap.classes.has('zk-toolbar-layout-top'), true);
		assert.equal(wrap.find(element => element.classes.has('zk-refresh-btn'))?.getAttribute('aria-label'), 'Click: Apply Selection and Update\nDouble-click: Refresh All');
		assert.equal(wrap.find(element => element.classes.has('zk-refresh-btn'))?.getAttribute('data-tooltip-classes'), 'zk-refresh-tooltip');
		assert.equal(wrap.find(element => element.classes.has('zk-full-tree-btn'))?.getAttribute('aria-label'), 'Full-Tree Mode');
		assert.ok(wrap.find(element => element.getAttribute('aria-label') === 'Focus Mode'));
		width = 500;
		wrap.getBoundingClientRect = () => ({ left: 0, top: 0, width, height: 600 });
		TestResizeObserver.notify();
		assert.equal(wrap.classes.has('zk-toolbar-layout-left-bottom'), true);
		assert.equal(wrap.find(element => element.classes.has('zk-toolbar-vertical')) !== undefined, true);
		plugin.settings.toolbarPosition = 'right-bottom';
		wrap.find(element => element.classes.has('zk-refresh-btn'))!.emit('dblclick');
		assert.equal(wrap.classes.has('zk-toolbar-layout-right-bottom'), true);
	} finally { view.unload(); restore(); }
});

test('card links keep an equivalent-ID sibling file, exclude only self, and sort naturally', () => {
	const links = partitionPreviewLinks('self.md', 'G250.1', [
		{ path: 'self.md', id: 'G250/1', title: 'Self' },
		{ path: 'duplicate.md', id: 'G250/1', title: 'Duplicate' },
		{ path: 'ten.md', id: 'G250/10', title: 'Ten' },
		{ path: 'two.md', id: 'G250.2', title: 'Two' },
		{ path: 'other.md', id: 'X/1', title: 'Other' },
	], settings);
	assert.deepEqual(links.inner.map(link => link.path), ['duplicate.md', 'two.md', 'ten.md']);
	assert.deepEqual(links.outer.map(link => link.path), ['other.md']);
});

test('card link switches do not leave an empty footer', async () => {
	const restore = installTestDocument();
	const fixture = makeFixture([
		{ path: 'source.md', fm: { zettelkasten: 'H/1' } },
		{ path: 'target.md', fm: { zettelkasten: 'H/2' } },
	]);
	const parent = new TestElement();
	const app = {
		metadataCache: { ...fixture.metadata, resolvedLinks: { 'source.md': { 'target.md': 1 } } },
		workspace: { openLinkText() {} },
		vault: {
			read: async () => 'body',
			getAbstractFileByPath: (path: string) => fixture.files.find(file => file.path === path) ?? null,
		},
	};
	const card = new CardPreview(app as never, parent as unknown as HTMLElement, { ...settings, showInnerLinks: false, showOuterLinks: false }, () => {});
	try {
		card.load();
		await card.show(fixture.files[0]!, 'H/1');
		assert.equal(parent.find(element => element.classes.has('zk-card-footer')), undefined);
	} finally {
		card.unload(); restore();
	}
});

test('Overview follows Bases property order, retains local drag order, and resizes without rebuilding', async () => {
	const restore = installTestDocument();
	const fixture = makeFixture([{ path: 'root.md', fm: { zettelkasten: 'H', alpha: 'A', beta: 'B' } }]);
	setHost({ metadataCache: fixture.metadata, workspace: { on: () => ({ off() {} }), openLinkText() {} } });
	const plugin = { settings, settingsChanges: { subscribe: () => () => {} } } as unknown as ZkMindMapPlugin;
	const parent = new TestElement();
	const view = new ZkOverviewView(undefined as never, parent as unknown as HTMLElement, plugin);
	let order = ['note.alpha', 'note.beta'] as BasesPropertyId[];
	Object.assign(view, { config: { getOrder: () => order, getDisplayName: (property: string) => property.replace('note.', '') } });
	view.data = { ...fixture.data, properties: [...order] } as unknown as BasesQueryResult;
	try {
		view.load(); view.onDataUpdated();
		const headers = () => parent.find(element => element.tag === 'thead')!.children[0]!.children;
		const labels = () => headers().map(header => header.find(element => element.classes.has('zk-column-label'))!.textContent);
		assert.deepEqual(labels().slice(4), ['alpha', 'beta']);
		assert.equal(headers().slice(0, 4).every(header => header.classes.has('zk-fixed-column-header')), true);
		assert.equal(headers().slice(0, 4).every(header => header.find(element => element.classes.has('zk-fixed-column-indicator')) !== undefined), true);
		assert.equal(headers()[3]!.classes.has('zk-fixed-column-end'), true);
		assert.equal(headers()[4]!.classes.has('zk-dynamic-column-header'), true);
		assert.equal(headers()[4]!.getAttribute('title'), 'alpha — Drag to reorder; click to sort');
		assert.equal(headers()[4]!.find(element => element.classes.has('zk-column-label'))!.getAttribute('title'), 'alpha');
		assert.deepEqual(labels().slice(0, 4), ['Tree', 'ID ↑', '#', 'Date']);
		assert.equal(headers()[1]!.getAttribute('title'), 'Zettelkasten ID — Fixed column; click to sort');
		const firstBodyRow = parent.find(element => element.tag === 'tbody')!.children[0]!;
		assert.equal(firstBodyRow.children.slice(0, 4).every(cell => cell.classes.has('zk-fixed-column-cell')), true);
		assert.equal(firstBodyRow.children[3]!.classes.has('zk-fixed-column-end'), true);
		assert.equal(parent.find(element => element.tag === 'table')!.style.width, '880px');

		const dataTransfer = { value: '', setData(_type: string, value: string) { this.value = value; }, getData() { return this.value; } };
		let currentHeaders = headers();
		currentHeaders[5]!.emit('dragstart', { dataTransfer });
		assert.equal(dataTransfer.value, 'note.beta');
		currentHeaders[4]!.emit('drop', { dataTransfer });
		assert.deepEqual(labels().slice(4), ['beta', 'alpha']);
		parent.find(element => element.tag === 'thead')!.children[0]!.children[4]!.emit('click');
		assert.match(headers()[1]!.find(element => element.classes.has('zk-column-label'))!.textContent, /↑/);
		view.onDataUpdated();
		assert.deepEqual(labels().slice(4), ['beta', 'alpha']);

		order = ['note.beta', 'note.alpha'];
		view.data = { ...fixture.data, properties: [...order] } as unknown as BasesQueryResult;
		view.onDataUpdated();
		assert.deepEqual(labels().slice(4), ['beta', 'alpha']);
		order = ['note.alpha', 'note.beta'];
		view.data = { ...fixture.data, properties: [...order] } as unknown as BasesQueryResult;
		view.onDataUpdated();
		assert.deepEqual(labels().slice(4), ['alpha', 'beta']);

		const table = parent.find(element => element.tag === 'table')!;
		currentHeaders = headers();
		currentHeaders[0]!.find(element => element.classes.has('zk-column-resizer'))!.emit('mousedown', { clientX: 10 });
		(document.defaultView as unknown as TestElement).emit('mousemove', { clientX: 70 });
		assert.equal(parent.find(element => element.tag === 'table'), table);
		assert.equal(currentHeaders[0]!.style.width, '860px');
		assert.equal(table.style.width, '1520px');
		(document.defaultView as unknown as TestElement).emit('mouseup');

		await new Promise(resolve => setTimeout(resolve, 260));
		currentHeaders[2]!.emit('click');
		assert.match(headers()[2]!.find(element => element.classes.has('zk-column-label'))!.textContent, /↑/);
	} finally {
		view.unload(); restore();
	}
});
