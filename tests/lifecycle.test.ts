import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Component, type App, type BasesQueryResult } from 'obsidian';
import ZkMindMapPlugin from '../src/main';
import { ZkMindMapView } from '../src/zkMindMapView';
import { ZkOverviewView } from '../src/overview/overviewView';
import { CardPreview } from '../src/ui/cardPreview';
import { Component as TestComponent, MarkdownRenderer, setHost } from './support/obsidian';
import { TestElement, TestResizeObserver, installTestDocument } from './support/dom';
import { instances, latestRender } from './support/markmap';
import { makeFixture, settings } from './support/fixtures';

function deferred<T>() {
	let resolve!: (value: T) => void, reject!: (error: Error) => void;
	const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
	return { promise, resolve, reject };
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
function eventSource() {
	const listeners = new Map<string, Set<(...args: any[]) => void>>();
	const on = (name: string, callback: (...args: any[]) => void) => {
		const group = listeners.get(name) ?? new Set();
		group.add(callback); listeners.set(name, group);
		return { off: () => group.delete(callback) };
	};
	return {
		on,
		emit(name: string, ...args: any[]) { for (const callback of listeners.get(name) ?? []) callback(...args); },
		count(name: string) { return listeners.get(name)?.size ?? 0; },
	};
}
const fixture = () => makeFixture([
	{ path: 'a.md', fm: { zettelkasten: 'H/3', custom: 'Q:1', title: 'New title' } },
	{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
]);
function setup() {
	const restore = installTestDocument();
	const events = new TestElement();
	const cacheEvents = eventSource(), vaultEvents = eventSource();
	const data = fixture();
	const reads: string[] = [];
	const app = {
		metadataCache: { ...data.metadata, resolvedLinks: {}, on: cacheEvents.on },
		workspace: {
			activeLeaf: { view: {} }, // A Bases view is not the leaf view.
			on: (name: string, callback: () => void) => {
				events.addEventListener(name, callback);
				return { off: () => events.removeEventListener(name, callback) };
			},
			openLinkText() {},
		},
		vault: { read: async (file: { path: string }) => { reads.push(file.path); return file.path; }, on: vaultEvents.on },
	};
	setHost(app);
	const plugin = new ZkMindMapPlugin(undefined as never, undefined as never);
	plugin.settings = { ...settings };
	const parent = new TestElement();
	const view = new ZkMindMapView(undefined as never, parent as unknown as HTMLElement, plugin);
	view.load();
	view.data = { ...data.data, properties: [] } as unknown as BasesQueryResult;
	return { app, parent, view, plugin, data, events, cacheEvents, vaultEvents, reads, dispose() { view.unload(); restore(); } };
}
const count = (parent: TestElement) => parent.find(el => el.classes.has('zk-toolbar-result-count'))?.textContent;
const refresh = (parent: TestElement) => parent.find(el => el.classes.has('zk-refresh-btn'))!.emit('dblclick');
function label(parent: TestElement, path = 'a.md') {
	const svg = parent.find(el => el.tag === 'svg')!;
	const target = svg.createEl('foreignObject', { cls: 'markmap-foreign' }).createEl('span', { attr: { 'data-zkkey': encodeURIComponent(`file:${path}`) } });
	return { svg, target };
}

test('first render, visible inactive panes, hidden latest-data coalescing and observer recovery', async () => {
	const s = setup();
	try {
		s.parent.shown = false;
		s.view.onDataUpdated();
		assert.equal(count(s.parent), '2 notes');
		const before = instances.length;
		s.view.data = { groupedData: [], properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated();
		s.view.data = { groupedData: [{ entries: [s.data.entries[0]] }], properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated();
		assert.equal(instances.length, before);
		s.parent.shown = true;
		s.events.emit('layout-change'); s.events.emit('active-leaf-change'); TestResizeObserver.notify();
		await tick();
		assert.equal(count(s.parent), '1 notes');
		assert.equal(instances.length, before);
		assert.equal(instances.at(-1)?.updates, 1);
		s.view.data = { ...s.data.data, properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated(); // Visible but unrelated active leaf: still updates.
		assert.equal(count(s.parent), '2 notes');
		s.parent.shown = false;
		s.view.data = { groupedData: [], properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated();
		s.parent.shown = true; TestResizeObserver.notify(); await tick();
		assert.ok(s.parent.find(el => el.classes.has('zk-empty-msg')));
		s.view.data = { ...s.data.data, properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated();
		assert.equal(count(s.parent), '2 notes');
	} finally { s.dispose(); }
});

test('saved settings invalidate both views; Refresh forces latest fields, delimiters, colors and labels', async () => {
	const s = setup();
	const overviewParent = new TestElement();
	const overview = new ZkOverviewView(undefined as never, overviewParent as unknown as HTMLElement, s.plugin);
	overview.load(); overview.data = s.view.data;
	try {
		s.view.onDataUpdated(); overview.onDataUpdated();
		s.parent.shown = false; overviewParent.shown = false;
		Object.assign(s.plugin.settings, { zkIdField: 'custom', zkTitleField: 'title', delimiters: ':', nodeDisplayFields: ['zkTitle'], colorNormal: '#abcdef' });
		const saved = deferred<void>();
		s.plugin.saveData = () => saved.promise;
		const saving = s.plugin.saveSettings();
		saved.resolve(); await saving;
		refresh(s.parent); // Force update even while hidden.
		assert.equal(count(s.parent), '1 notes');
		const content = latestRender.root.children?.[0]?.content ?? '';
		assert.match(content, /New title/);
		assert.equal(latestRender.options.color({ content }), '#abcdef');
		overviewParent.shown = true;
		s.events.emit('layout-change'); await tick();
		const row = overviewParent.find(el => el.tag === 'tbody')!.children[0]!;
		assert.equal(row.children[1]?.textContent, 'Q');
		assert.equal(row.children[2]?.textContent, '1');
		s.plugin.settings.zkIdField = 'missing'; await s.plugin.saveSettings(); refresh(s.parent);
		assert.match(s.parent.find(el => el.classes.has('zk-empty-msg'))!.textContent, /missing/);
		s.plugin.settings.zkIdField = 'zettelkasten'; s.plugin.settings.delimiters = '/,.';
		await s.plugin.saveSettings();
		s.parent.shown = true; TestResizeObserver.notify(); await tick();
		assert.equal(count(s.parent), '2 notes');
	} finally { overview.unload(); s.dispose(); }
});

test('rebuild destroys old maps, removes listeners, cancels fits and pending clicks; unload blocks late updates', async () => {
	const s = setup();
	const start = instances.length;
	try {
		s.view.onDataUpdated();
		const old = label(s.parent);
		old.svg.emit('click', { target: old.target });
		for (let i = 0; i < 5; i++) refresh(s.parent);
		assert.equal((document as unknown as TestElement).listeners.get('click')?.length, 1);
		assert.equal(old.svg.listeners.get('click')?.length, 0);
		assert.ok(instances.slice(start, -1).every(map => map.destroyed));
		const current = label(s.parent);
		current.svg.emit('click', { target: current.target });
		s.events.emit('resize');
		s.view.unload();
		s.view.onDataUpdated(); s.plugin.settingsChanges.notify();
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.ok(instances.slice(start).every(map => map.destroyed && map.fits === 0));
		assert.deepEqual(s.reads, []);
		assert.equal((document as unknown as TestElement).listeners.get('click')?.length, 0);
		assert.equal(TestResizeObserver.instances.size, 0);
		assert.ok([...s.events.listeners.values()].every(listeners => listeners.length === 0));
		assert.equal(s.parent.children[0]?.children.length, 0);
	} finally { s.dispose(); }
});

test('body-only Bases updates keep the existing mind map instead of flashing', () => {
	const s = setup();
	try {
		s.view.onDataUpdated();
		const map = instances.at(-1)!;
		const svg = s.parent.find(el => el.tag === 'svg');
		for (let i = 0; i < 5; i++) {
			s.view.data = {
				groupedData: s.data.data.groupedData.map(group => ({ entries: [...group.entries] })),
				properties: [],
			} as unknown as BasesQueryResult;
			s.view.onDataUpdated();
		}
		assert.equal(instances.at(-1), map);
		assert.equal(map.destroyed, false);
		assert.equal(s.parent.find(el => el.tag === 'svg'), svg);
	} finally { s.dispose(); }
});

test('single refresh preserves the canvas and folds, double refresh rebuilds', async () => {
	const s = setup();
	try {
		s.view.onDataUpdated();
		const map = instances.at(-1)!;
		map.state.data!.payload = { fold: 1 };
		const button = s.parent.find(el => el.classes.has('zk-refresh-btn'))!;
		button.emit('click', { detail: 1 });
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.equal(instances.at(-1), map);
		assert.equal(map.state.data!.payload?.fold, 1);
		button.emit('click', { detail: 1 });
		button.emit('click', { detail: 2 });
		button.emit('dblclick');
		assert.notEqual(instances.at(-1), map);
	} finally { s.dispose(); }
});

test('single refresh reveals a selected note behind folded ancestors while keeping other branches folded', async () => {
	const s = setup();
	const data = makeFixture([
		{ path: 'root.md', fm: { zettelkasten: 'H' } },
		{ path: 'parent.md', fm: { zettelkasten: 'H/1' } },
		{ path: 'target.md', fm: { zettelkasten: 'H/1a' } },
		{ path: 'other.md', fm: { zettelkasten: 'H/2' } },
		{ path: 'other-child.md', fm: { zettelkasten: 'H/2a' } },
	]);
	s.app.metadataCache = { ...data.metadata, resolvedLinks: {}, on: s.cacheEvents.on };
	s.view.data = { ...data.data, properties: [] } as unknown as BasesQueryResult;
	try {
		s.view.onDataUpdated();
		const map = instances.at(-1)!;
		const all = (node: NonNullable<typeof map.state.data>): NonNullable<typeof map.state.data>[] => [node, ...node.children.flatMap(all)];
		const find = (id: string) => all(map.state.data!).find(node => node.content.includes(`data-zkgroup="${encodeURIComponent(`group:${id}`)}"`))!;
		find('H').payload = { fold: 1 };
		find('H/1').payload = { fold: 1 };
		find('H/2').payload = { fold: 1 };
		const input = s.parent.find(el => el.classes.has('zk-search-input'))!;
		input.value = 'target'; input.emit('input'); input.emit('keydown', { key: 'Enter' });
		s.parent.find(el => el.classes.has('zk-refresh-btn'))!.emit('click', { detail: 1 });
		await new Promise(resolve => setTimeout(resolve, 280));
		assert.equal(instances.at(-1), map);
		assert.equal(find('H').payload?.fold, 0);
		assert.equal(find('H/1').payload?.fold, 0);
		assert.equal(find('H/2').payload?.fold, 1);
		assert.match(find('H/1a').content, /zk-focus-label/);
	} finally { s.dispose(); }
});

test('saved metadata and file lifecycle events automatically synchronize duplicates and relevant labels without rebuilding the canvas', async () => {
	const s = setup();
	const setResult = (rows: { path: string; fm?: Record<string, unknown> }[]) => {
		const next = makeFixture(rows);
		s.app.metadataCache = { ...next.metadata, resolvedLinks: {}, on: s.cacheEvents.on };
		s.view.data = { ...next.data, properties: [] } as unknown as BasesQueryResult;
		return next;
	};
	const mapContents = (map: typeof instances[number]) => {
		const contents: string[] = [];
		const visit = (node: NonNullable<typeof map.state.data>) => { contents.push(node.content); node.children.forEach(visit); };
		visit(map.state.data!);
		return contents.join('\n');
	};
	try {
		s.plugin.settings.nodeDisplayFields = ['fileName'];
		s.view.onDataUpdated();
		const map = instances.at(-1)!;
		const svg = s.parent.find(el => el.tag === 'svg');
		map.state.data!.payload = { ...map.state.data!.payload, fold: 1 };

		const duplicate = setResult([
			{ path: 'a.md', fm: { zettelkasten: 'H/3' } },
			{ path: 'duplicate.md', fm: { zettelkasten: 'H.3' } },
			{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
		]);
		s.cacheEvents.emit('changed', duplicate.files[1]); await tick();
		assert.match(mapContents(map), /a/); assert.match(mapContents(map), /duplicate/);
		assert.equal(instances.at(-1), map);
		assert.equal(s.parent.find(el => el.tag === 'svg'), svg);
		assert.equal(map.state.data!.payload?.fold, 1);

		const renumbered = setResult([
			{ path: 'a.md', fm: { zettelkasten: 'H/3' } },
			{ path: 'duplicate.md', fm: { zettelkasten: 'H/5' } },
			{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
		]);
		s.cacheEvents.emit('changed', renumbered.files[1]); await tick();
		assert.doesNotMatch(mapContents(map), /⚠/);

		const renamed = setResult([
			{ path: 'renamed.md', fm: { zettelkasten: 'H/3' } },
			{ path: 'duplicate.md', fm: { zettelkasten: 'H/5' } },
			{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
		]);
		s.vaultEvents.emit('rename', renamed.files[0], 'a.md'); await tick();
		assert.match(mapContents(map), /renamed/);

		const deleted = setResult([
			{ path: 'renamed.md', fm: { zettelkasten: 'H/3' } },
			{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
		]);
		s.cacheEvents.emit('deleted', deleted.files[1]); await tick();
		assert.doesNotMatch(mapContents(map), /duplicate/);

		const beforeUnrelatedEdit = map.updates;
		s.cacheEvents.emit('changed', deleted.files[0]); await tick();
		assert.equal(map.updates, beforeUnrelatedEdit);
		assert.equal(instances.at(-1), map);
	} finally { s.dispose(); }
});

test('tree data updates reuse the canvas and preserve manual folds until an explicit Refresh', () => {
	const s = setup();
	try {
		s.view.onDataUpdated();
		const map = instances.at(-1)!;
		const svg = s.parent.find(el => el.tag === 'svg');
		const rootState = map.state.data!.state;
		map.state.data!.payload = { ...map.state.data!.payload, fold: 1 };

		const changed = makeFixture([
			{ path: 'a.md', fm: { zettelkasten: 'H/3a', title: 'Changed' } },
			{ path: 'b.md', fm: { zettelkasten: 'H/4' } },
			{ path: 'c.md', fm: { zettelkasten: 'H/5' } },
		]);
		s.app.metadataCache = { ...changed.metadata, resolvedLinks: {}, on: s.cacheEvents.on };
		s.view.data = { ...changed.data, properties: [] } as unknown as BasesQueryResult;
		s.view.onDataUpdated();

		assert.equal(instances.at(-1), map);
		assert.equal(s.parent.find(el => el.tag === 'svg'), svg);
		assert.equal(map.updates, 1);
		assert.equal(map.state.data!.state, rootState);
		assert.equal(map.state.data!.payload?.fold, 1);
		assert.equal(count(s.parent), '3 notes');

		refresh(s.parent);
		assert.notEqual(instances.at(-1), map);
		assert.equal(map.destroyed, true);
	} finally { s.dispose(); }
});

test('Overview unload releases a column resize even before mouseup', () => {
	const s = setup();
	const parent = new TestElement();
	const view = new ZkOverviewView(undefined as never, parent as unknown as HTMLElement, s.plugin);
	view.load(); view.data = s.view.data;
	try {
		view.onDataUpdated();
		parent.find(el => el.classes.has('zk-column-resizer'))!.emit('mousedown', { clientX: 10 });
		const win = document.defaultView as unknown as TestElement;
		assert.equal(win.listeners.get('mousemove')?.length, 1);
		view.unload();
		assert.equal(win.listeners.get('mousemove')?.length, 0);
		assert.equal(win.listeners.get('mouseup')?.length, 0);
	} finally { view.unload(); s.dispose(); }
});

test('preview A cannot replace B when reads finish out of order; close also invalidates pending reads', async () => {
	const s = setup();
	const owner = new Component(); owner.load();
	const a = deferred<string>(), b = deferred<string>();
	s.app.vault.read = file => file.path === 'a.md' ? a.promise : b.promise;
	const open = (i: number) => {
		const card = owner.addChild(new CardPreview(s.app as unknown as App, s.parent as unknown as HTMLElement, s.plugin.settings, () => owner.removeChild(card)));
		return { card, done: card.show(s.data.files[i]!, 'H') };
	};
	try {
		const first = open(0); owner.removeChild(first.card);
		const second = open(1);
		b.resolve('body B'); await second.done;
		a.resolve('body A'); await first.done;
		assert.equal(s.parent.find(el => el.classes.has('zk-card-body'))?.textContent, 'body B');
		owner.removeChild(second.card);
		const pending = deferred<string>(); s.app.vault.read = () => pending.promise;
		const third = open(0);
		s.parent.find(el => el.textContent === '×')!.emit('click');
		pending.resolve('late body'); await third.done;
		assert.equal(s.parent.find(el => el.classes.has('zk-card-panel')), undefined);
	} finally { owner.unload(); s.dispose(); }
});

test('refresh and unload invalidate previews during reads; read errors stay inside the card', async () => {
	const s = setup();
	try {
		s.view.onDataUpdated();
		for (const action of ['refresh', 'unload'] as const) {
			const pending = deferred<string>(); s.app.vault.read = () => pending.promise;
			const node = label(s.parent);
			node.svg.emit('click', { target: node.target });
			await new Promise(resolve => setTimeout(resolve, 270));
			assert.ok(s.parent.find(el => el.classes.has('zk-card-panel')));
			if (action === 'refresh') refresh(s.parent); else s.view.unload();
			pending.resolve('stale'); await tick();
			assert.equal(s.parent.find(el => el.classes.has('zk-card-panel')), undefined);
		}
		const card = new CardPreview(s.app as unknown as App, s.parent as unknown as HTMLElement, settings, () => {});
		card.load();
		s.app.vault.read = async () => { throw new Error('read failed'); };
		await card.show(s.data.files[0]!, 'H');
		assert.match(s.parent.find(el => el.classes.has('zk-card-body'))!.textContent, /Unable to load/);
		card.unload();
	} finally { s.dispose(); }
});

test('closing during Markdown rendering releases resources and ignores late completion or rejection', async () => {
	const s = setup();
	const original = MarkdownRenderer.render;
	try {
		for (const fail of [false, true]) {
			const pending = deferred<void>();
			let released = 0;
			MarkdownRenderer.render = async (_app, _body, element, _path, component) => {
				const child = component.addChild(new TestComponent());
				child.register(() => released++);
				await pending.promise;
				const lateChild = new TestComponent();
				lateChild.load(); lateChild.register(() => released++);
				component.addChild(lateChild);
				component.register(() => released++); // Late processor cleanup is immediate.
				element.setText('late Markdown');
			};
			const card = new CardPreview(s.app as unknown as App, s.parent as unknown as HTMLElement, settings, () => {});
			card.load();
			const done = card.show(s.data.files[0]!, 'H');
			await tick(); card.unload();
			assert.equal(released, 1);
			if (fail) pending.reject(new Error('render failed')); else pending.resolve();
			await done;
			assert.equal(released, fail ? 1 : 3);
			assert.equal(s.parent.find(el => el.classes.has('zk-card-panel')), undefined);
		}
		MarkdownRenderer.render = async () => { throw new Error('render failed'); };
		const failed = new CardPreview(s.app as unknown as App, s.parent as unknown as HTMLElement, settings, () => {});
		failed.load(); await failed.show(s.data.files[0]!, 'H');
		assert.match(s.parent.find(el => el.classes.has('zk-card-body'))!.textContent, /Unable to load/);
		failed.unload();
	} finally { MarkdownRenderer.render = original; s.dispose(); }
});
