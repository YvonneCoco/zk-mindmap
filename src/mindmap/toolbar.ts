import { Component, setTooltip } from 'obsidian';
import type { ToolbarPosition, ZkMindMapSettings } from '../settings';
import { getNoteCount } from '../tree/treeIndex';
import type { TreeIndex, ZkNode } from '../tree/types';
import { MindmapState } from '../ui/mindmapState';
import { getSearchLabel, searchNodes } from '../ui/nodeSearch';

const SLIDER_MAX = 11;
const MIN_HORIZONTAL_WIDTH = 680;
const TOOLBAR_LAYOUTS = ['top', 'bottom', 'left-bottom', 'right-bottom'] as const;
type ToolbarLayout = typeof TOOLBAR_LAYOUTS[number];

/*!
 * Lucide refresh-cw icon: https://lucide.dev/icons/refresh-cw
 * ISC License — Copyright (c) 2026 Lucide Icons and Contributors
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */
// The SVG is bundled into main.js; no icon is fetched by the plugin at runtime.
const REFRESH_ICON = '<svg class="zk-toolbar-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>';

export function resolveToolbarLayout(position: ToolbarPosition, paneWidth: number, horizontalWidth = MIN_HORIZONTAL_WIDTH): ToolbarLayout {
	return position === 'auto' ? (paneWidth < horizontalWidth ? 'left-bottom' : 'top') : position;
}

function sliderValue(value: number): string {
	return value >= 999 ? String(SLIDER_MAX) : String(value);
}

function rangeValue(value: string): number {
	return Number(value) === SLIDER_MAX ? 999 : Number(value);
}

export interface MindmapToolbarUiState {
	searchQuery: string;
	searchInputVisible: boolean;
	searchSelected: boolean;
}

export function createToolbarUiState(): MindmapToolbarUiState {
	return { searchQuery: '', searchInputVisible: false, searchSelected: false };
}

interface ToolbarOptions {
	scope: Component;
	wrap: HTMLElement;
	index: TreeIndex;
	state: MindmapState;
	ui: MindmapToolbarUiState;
	settings: ZkMindMapSettings;
	refresh: () => void;
	refreshPreservingState: () => void;
}

export interface MindmapToolbarController {
	updateIndex(index: TreeIndex): void;
}

export function renderMindmapToolbar({ scope, wrap, index, state, ui, settings, refresh, refreshPreservingState }: ToolbarOptions): MindmapToolbarController {
	let currentIndex = index;
	const toolbar = wrap.createDiv('zk-toolbar');
	const resultCount = toolbar.createEl('span', {
		cls: 'zk-toolbar-result-count',
	});
	const updateResultCount = () => {
		const appliedFocus = state.applied.focusKey ? currentIndex.nodes.get(state.applied.focusKey) : undefined;
		const count = getNoteCount(currentIndex, state.applied.focusKey);
		resultCount.setText(appliedFocus ? `Focus: ${appliedFocus.rootId} · ${count} notes` : `${count} notes`);
	};
	updateResultCount();

	const beforeLabel = toolbar.createEl('span', { cls: 'zk-toolbar-label' });
	const beforeSlider = toolbar.createEl('input', { cls: 'zk-slider zk-slider-rtl' }) as HTMLInputElement;
	beforeSlider.type = 'range'; beforeSlider.min = '0'; beforeSlider.max = String(SLIDER_MAX);
	beforeSlider.value = sliderValue(state.pending.before);
	beforeLabel.setText(`↑${beforeSlider.value === String(SLIDER_MAX) ? 'MAX' : beforeSlider.value}`);
	scope.registerDomEvent(beforeSlider, 'input', () => {
		state.setBefore(rangeValue(beforeSlider.value));
		beforeLabel.setText(`↑${beforeSlider.value === String(SLIDER_MAX) ? 'MAX' : beforeSlider.value}`);
	});

	const fullTreeBtn = toolbar.createEl('button', { cls: 'zk-toolbar-btn zk-full-tree-btn', text: 'Full tree' });
	setTooltip(fullTreeBtn, 'Full-Tree Mode');
	const searchWrap = toolbar.createDiv('zk-search-wrap');
	const searchBtn = searchWrap.createEl('button', { cls: 'zk-toolbar-btn zk-icon-btn' });
	setTooltip(searchBtn, 'Focus Mode');
	searchBtn.innerHTML = '<svg class="zk-toolbar-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
	const searchInput = searchWrap.createEl('input', { cls: 'zk-search-input' }) as HTMLInputElement;
	searchInput.type = 'text';
	searchInput.placeholder = 'Search by filename or Zettelkasten ID';
	searchInput.value = ui.searchQuery;
	searchInput.style.display = ui.searchInputVisible ? 'block' : 'none';
	if (ui.searchSelected) searchInput.dataset.selected = '1';
	const dropdown = searchWrap.createDiv('zk-search-dropdown');
	dropdown.style.display = 'none';

	const afterSlider = toolbar.createEl('input', { cls: 'zk-slider' }) as HTMLInputElement;
	afterSlider.type = 'range'; afterSlider.min = '0'; afterSlider.max = String(SLIDER_MAX);
	afterSlider.value = sliderValue(state.pending.after);
	const afterLabel = toolbar.createEl('span', { cls: 'zk-toolbar-label' });
	afterLabel.setText(`↓${afterSlider.value === String(SLIDER_MAX) ? 'MAX' : afterSlider.value}`);
	scope.registerDomEvent(afterSlider, 'input', () => {
		state.setAfter(rangeValue(afterSlider.value));
		afterLabel.setText(`↓${afterSlider.value === String(SLIDER_MAX) ? 'MAX' : afterSlider.value}`);
	});
	const refreshBtn = toolbar.createEl('button', {
		cls: 'zk-toolbar-btn zk-icon-btn zk-refresh-btn',
	});
	setTooltip(refreshBtn, 'Click: Apply Selection and Update\nDouble-click: Refresh All', { classes: ['zk-refresh-tooltip'] });
	refreshBtn.innerHTML = REFRESH_ICON;

	const horizontalWidth = Math.max(MIN_HORIZONTAL_WIDTH, Number(toolbar.scrollWidth) + 16 || 0);
	const updateLayout = () => {
		const paneWidth = wrap.getBoundingClientRect().width;
		wrap.style.setProperty('--zk-pane-width', `${paneWidth}px`);
		const layout = resolveToolbarLayout(settings.toolbarPosition, paneWidth, horizontalWidth);
		for (const option of TOOLBAR_LAYOUTS) wrap.removeClass(`zk-toolbar-layout-${option}`);
		wrap.addClass(`zk-toolbar-layout-${layout}`);
		if (layout === 'left-bottom' || layout === 'right-bottom') toolbar.addClass('zk-toolbar-vertical');
		else toolbar.removeClass('zk-toolbar-vertical');
	};
	updateLayout();
	const layoutObserver = new ResizeObserver(updateLayout);
	layoutObserver.observe(wrap);
	scope.register(() => layoutObserver.disconnect());

	const syncPendingControls = () => {
		const full = state.pending.focusKey === null;
		beforeSlider.disabled = full;
		if (full) {
			beforeSlider.value = String(SLIDER_MAX);
			beforeLabel.setText('↑MAX');
			fullTreeBtn.addClass('zk-btn-active');
		} else {
			beforeSlider.value = sliderValue(state.pending.before);
			beforeLabel.setText(`↑${beforeSlider.value === String(SLIDER_MAX) ? 'MAX' : beforeSlider.value}`);
			fullTreeBtn.removeClass('zk-btn-active');
		}
		if (ui.searchInputVisible || ui.searchSelected) searchBtn.addClass('zk-btn-active');
		else searchBtn.removeClass('zk-btn-active');
	};
	syncPendingControls();

	const applySelection = (node: ZkNode) => {
		if (!node.entry) return;
		state.select(node.key, settings.defaultExpandFrom, settings.defaultLayer);
		ui.searchSelected = true;
		ui.searchQuery = `${node.id}　${node.duplicate ? node.entry.file.path : node.entry.file.basename}`;
		searchInput.value = ui.searchQuery;
		searchInput.dataset.selected = '1';
		beforeSlider.value = sliderValue(state.pending.before);
		afterSlider.value = sliderValue(state.pending.after);
		afterLabel.setText(`↓${afterSlider.value === String(SLIDER_MAX) ? 'MAX' : afterSlider.value}`);
		dropdown.style.display = 'none';
		searchInput.removeClass('zk-search-nomatch');
		syncPendingControls();
	};

	scope.registerDomEvent(fullTreeBtn, 'click', () => {
		state.fullTree();
		Object.assign(ui, { searchQuery: '', searchSelected: false, searchInputVisible: false });
		refresh();
	});
	scope.registerDomEvent(searchBtn, 'click', () => {
		if (!ui.searchInputVisible) {
			ui.searchInputVisible = true;
			searchInput.style.display = 'block';
			searchInput.focus();
			syncPendingControls();
			return;
		}
		Object.assign(ui, { searchInputVisible: false, searchQuery: '', searchSelected: false });
		state.fullTree();
		refresh();
	});

	let resultsScope: Component | null = null;
	const showResults = () => {
		ui.searchQuery = searchInput.value;
		if (resultsScope) scope.removeChild(resultsScope);
		resultsScope = scope.addChild(new Component());
		dropdown.empty();
		if (searchInput.dataset.selected) delete searchInput.dataset.selected;
		ui.searchSelected = false;
		state.clearPendingFocus();
		syncPendingControls();
		const query = searchInput.value.trim();
		if (!query) {
			dropdown.style.display = 'none';
			searchInput.removeClass('zk-search-nomatch');
			return;
		}
		const results = searchNodes(currentIndex, query);
		if (!results.length) {
			dropdown.style.display = 'none';
			searchInput.addClass('zk-search-nomatch');
			return;
		}
		searchInput.removeClass('zk-search-nomatch');
		dropdown.style.display = 'block';
		for (const result of results) {
			const item = dropdown.createDiv('zk-search-item');
			item.setText(getSearchLabel(result));
			resultsScope.registerDomEvent(item, 'mousedown', event => { event.preventDefault(); applySelection(result); });
		}
	};
	scope.registerDomEvent(searchInput, 'input', showResults);
	scope.registerDomEvent(searchInput, 'keydown', event => {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		const match = searchNodes(currentIndex, searchInput.value)[0];
		if (match) applySelection(match);
	});
	scope.registerDomEvent(wrap.ownerDocument, 'click', event => {
		if (!searchWrap.contains(event.target as Node)) dropdown.style.display = 'none';
	});
	let refreshTimer: ReturnType<typeof setTimeout> | null = null;
	scope.register(() => { if (refreshTimer !== null) clearTimeout(refreshTimer); });
	scope.registerDomEvent(refreshBtn, 'click', event => {
		if (event.detail > 1) return;
		if (refreshTimer !== null) clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => {
		refreshTimer = null;
		state.setBefore(rangeValue(beforeSlider.value));
		state.setAfter(rangeValue(afterSlider.value));
		state.apply();
		refreshPreservingState();
		}, 250);
	});
	scope.registerDomEvent(refreshBtn, 'dblclick', () => {
		if (refreshTimer !== null) clearTimeout(refreshTimer);
		refreshTimer = null;
		state.setBefore(rangeValue(beforeSlider.value));
		state.setAfter(rangeValue(afterSlider.value));
		state.apply();
		refresh();
	});

	return {
		updateIndex(nextIndex) {
			currentIndex = nextIndex;
			updateResultCount();
		},
	};
}
