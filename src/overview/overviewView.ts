import { type HoverParent, type HoverPopover, type BasesPropertyId, type QueryController } from 'obsidian';
import type ZkMindMapPlugin from '../main';
import { ManagedBasesView } from '../ui/managedBasesView';
import { compareZkId, compareZkRootId } from '../zkParser';
import { collectZkEntries } from '../tree/entries';
import { buildTreeIndex } from '../tree/treeIndex';
import { createOverviewRows, type OverviewRow, type OverviewSortValue } from './overviewRows';

export const ZK_OVERVIEW_VIEW_TYPE = 'zk-overview';
type FixedColumnKey = 'fileName' | 'zkId' | 'notesNum' | 'dateCreated';
type ColumnKey = FixedColumnKey | BasesPropertyId;

interface OverviewColumn {
	key: ColumnKey;
	label: string;
	fullLabel?: string;
	property?: BasesPropertyId;
	fixed?: boolean;
	fixedBoundary?: boolean;
}

function defaultColumnWidth(column: OverviewColumn): number {
	if (column.key === 'fileName') return 220;
	if (column.key === 'zkId') return 120;
	if (column.key === 'notesNum') return 90;
	if (column.key === 'dateCreated') return 130;
	return Math.max(160, Math.min(300, column.label.length * 9 + 36));
}

function compareText(left: string, right: string): number {
	return left.localeCompare(right, undefined, { sensitivity: 'base' });
}

function compareTyped(left: OverviewSortValue, right: OverviewSortValue): number {
	if (left.type === right.type && typeof left.value === 'number' && typeof right.value === 'number') {
		return left.value - right.value;
	}
	return compareText(String(left.value), String(right.value));
}

/** Empty values stay last in either direction; ties remain stable by ZK ID and file path. */
export function sortOverviewRows(
	rows: OverviewRow[], key: ColumnKey, ascending: boolean, settings: { delimiters?: string | string[] },
): void {
	rows.sort((left, right) => {
		let comparison = 0;
		let leftMissing = false;
		let rightMissing = false;
		if (key === 'notesNum') {
			comparison = left.notesNum - right.notesNum;
		} else if (key === 'dateCreated') {
			leftMissing = left.dateCreatedTimestamp === null;
			rightMissing = right.dateCreatedTimestamp === null;
			comparison = (left.dateCreatedTimestamp ?? 0) - (right.dateCreatedTimestamp ?? 0);
		} else if (key === 'zkId') {
			comparison = compareZkRootId(left.zkId, right.zkId, settings);
		} else if (key === 'fileName') {
			comparison = compareText(left.fileName, right.fileName);
		} else {
			const leftValue = left.basePropertySortValues.get(key) ?? null;
			const rightValue = right.basePropertySortValues.get(key) ?? null;
			leftMissing = leftValue === null;
			rightMissing = rightValue === null;
			if (leftValue && rightValue) comparison = compareTyped(leftValue, rightValue);
		}
		if (leftMissing !== rightMissing) return leftMissing ? 1 : -1;
		if (comparison !== 0) return ascending ? comparison : -comparison;
		return compareZkId(left.zkId, right.zkId, settings) || compareText(left.filePath, right.filePath);
	});
}

function sameOrder(left: readonly BasesPropertyId[], right: readonly BasesPropertyId[]): boolean {
	return left.length === right.length && left.every((property, index) => property === right[index]);
}

export class ZkOverviewView extends ManagedBasesView implements HoverParent {
	readonly type = ZK_OVERVIEW_VIEW_TYPE;
	hoverPopover: HoverPopover | null = null;
	private sortKey: ColumnKey = 'zkId';
	private sortAsc = true;
	private visibleProperties: BasesPropertyId[] = [];
	private propertyOrder: BasesPropertyId[] = [];
	private basesPropertyOrder: BasesPropertyId[] = [];
	private stopResize: (() => void) | null = null;
	private columnWidths = new Map<string, number>();
	private lastDropAt = 0;

	constructor(controller: QueryController, parentEl: HTMLElement, plugin: ZkMindMapPlugin) {
		super(controller, parentEl, plugin, 'zk-overview-wrap');
	}

	onunload(): void {
		this.stopResize?.();
		super.onunload();
	}

	protected renderView(): void {
		this.renderTable();
	}

	private readPropertyOrder(): BasesPropertyId[] {
		const selected = this.data.properties;
		const configured = this.config?.getOrder?.() ?? selected;
		return [
			...configured.filter(property => selected.includes(property)),
			...selected.filter(property => !configured.includes(property)),
		];
	}

	private syncProperties(): void {
		const basesOrder = this.readPropertyOrder();
		if (!sameOrder(basesOrder, this.basesPropertyOrder)) {
			this.propertyOrder = [...basesOrder];
			this.basesPropertyOrder = [...basesOrder];
		}
		this.visibleProperties = this.propertyOrder.filter(property => basesOrder.includes(property));
		if (!['fileName', 'zkId', 'notesNum', 'dateCreated', ...this.visibleProperties].includes(this.sortKey)) {
			this.sortKey = 'fileName';
			this.sortAsc = true;
		}
	}

	private renderTable(): void {
		this.wrap.empty();
		this.syncProperties();
		const entries = collectZkEntries(this.data, this.app.metadataCache, this.plugin.settings);
		const index = buildTreeIndex(entries, this.plugin.settings);
		const rows = createOverviewRows(index, this.visibleProperties, this.plugin.settings.dateFormat);
		sortOverviewRows(rows, this.sortKey, this.sortAsc, this.plugin.settings);

		const header = this.wrap.createDiv('zk-header');
		header.createEl('span', { text: `📚 Zettelkasten Overview　${index.trees.size} Trees` });
		const columns: OverviewColumn[] = [
			{ key: 'fileName', label: 'Tree', fixed: true },
			{ key: 'zkId', label: 'ID', fullLabel: 'Zettelkasten ID', fixed: true },
			{ key: 'notesNum', label: '#', fullLabel: 'Note count', fixed: true },
			{ key: 'dateCreated', label: 'Date', fullLabel: 'Creation date', fixed: true, fixedBoundary: true },
			...this.visibleProperties.map(property => ({ key: property, label: this.config.getDisplayName(property), property })),
		];
		const table = this.wrap.createEl('table', { cls: 'zk-table' });
		table.style.tableLayout = 'fixed';
		table.style.minWidth = '100%';
		const updateTableWidth = () => {
			table.style.width = `${columns.reduce((width, column) => width + (this.columnWidths.get(column.key) ?? defaultColumnWidth(column)), 0)}px`;
		};
		updateTableWidth();
		const hr = table.createEl('thead').createEl('tr');
		for (const column of columns) this.renderHeader(hr, column, updateTableWidth);

		const tbody = table.createEl('tbody');
		for (const row of rows) {
			const tr = tbody.createEl('tr');
			if (row.isVirtual) tr.addClass('zk-virtual-row');
			const title = tr.createEl('td');
			title.addClass('zk-fixed-column-cell');
			if (row.filePath) {
				const link = title.createEl('a', { text: row.fileName, cls: 'zk-link' });
				link.onclick = event => {
					event.preventDefault();
					void this.app.workspace.openLinkText(row.filePath, '', false);
				};
			} else title.setText(row.fileName);
			tr.createEl('td', { text: row.zkId || '—', cls: 'zk-fixed-column-cell' });
			tr.createEl('td', { text: row.notesNum > 0 ? String(row.notesNum) : '—', cls: 'zk-fixed-column-cell' });
			tr.createEl('td', { text: row.dateCreated, cls: 'zk-fixed-column-cell zk-fixed-column-end' });
			for (const property of this.visibleProperties) tr.createEl('td', { text: row.baseProperties.get(property) ?? '—' });
		}
		if (!rows.length) {
			this.wrap.createDiv('zk-empty').createEl('p', {
				text: `No notes matched. Ensure the Bases filter includes a non-empty ${this.plugin.settings.zkIdField} field.`,
			});
		}
	}

	private renderHeader(row: HTMLTableRowElement, column: OverviewColumn, updateTableWidth: () => void): void {
		const th = row.createEl('th', { text: '' });
		th.addClass(column.fixed ? 'zk-fixed-column-header' : 'zk-dynamic-column-header');
		if (column.fixedBoundary) th.addClass('zk-fixed-column-end');
		th.style.cursor = 'pointer';
		th.style.position = 'relative';
		th.style.width = `${this.columnWidths.get(column.key) ?? defaultColumnWidth(column)}px`;
		const fullLabel = column.fullLabel ?? column.label;
		const interactionHint = column.fixed ? 'Fixed column; click to sort' : 'Drag to reorder; click to sort';
		th.setAttribute('title', `${fullLabel} — ${interactionHint}`);
		th.setAttribute('aria-label', `${fullLabel}. ${interactionHint}`);
		const heading = th.createDiv('zk-column-heading');
		if (column.fixed) {
			const indicator = heading.createSpan({ cls: 'zk-fixed-column-indicator' });
			indicator.setAttribute('aria-hidden', 'true');
			indicator.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg>';
		}
		const label = heading.createSpan({
			cls: 'zk-column-label',
			text: column.key === this.sortKey ? `${column.label}${this.sortAsc ? ' ↑' : ' ↓'}` : column.label,
		});
		label.setAttribute('title', fullLabel);
		th.onclick = () => {
			if (Date.now() - this.lastDropAt < 250) return;
			if (column.key === this.sortKey) this.sortAsc = !this.sortAsc;
			else {
				this.sortKey = column.key;
				this.sortAsc = true;
			}
			this.renderTable();
		};
		if (column.property) this.registerColumnDrag(th, column.property);
		const resize = th.createDiv('zk-column-resizer');
		resize.addEventListener('mousedown', event => {
			this.stopResize?.();
			const win = this.wrap.ownerDocument.defaultView!;
			event.preventDefault();
			event.stopPropagation();
			const startX = event.clientX;
			const startWidth = th.getBoundingClientRect().width;
			const onMove = (moveEvent: MouseEvent) => {
				const nextWidth = Math.max(80, startWidth + moveEvent.clientX - startX);
				this.columnWidths.set(column.key, nextWidth);
				th.style.width = `${nextWidth}px`;
				updateTableWidth();
			};
			const onUp = () => {
				win.removeEventListener('mousemove', onMove);
				win.removeEventListener('mouseup', onUp);
				this.stopResize = null;
			};
			this.stopResize = onUp;
			win.addEventListener('mousemove', onMove);
			win.addEventListener('mouseup', onUp);
		});
	}

	private registerColumnDrag(header: HTMLTableCellElement, targetProperty: BasesPropertyId): void {
		header.draggable = true;
		header.addEventListener('dragstart', event => event.dataTransfer?.setData('text/plain', targetProperty));
		header.addEventListener('dragover', event => event.preventDefault());
		header.addEventListener('drop', event => {
			event.preventDefault();
			const source = event.dataTransfer?.getData('text/plain') as BasesPropertyId | undefined;
			if (!source || source === targetProperty || !this.propertyOrder.includes(source)) return;
			const reordered = this.propertyOrder.filter(property => property !== source);
			reordered.splice(reordered.indexOf(targetProperty), 0, source);
			this.propertyOrder = reordered;
			this.lastDropAt = Date.now();
			this.renderTable();
		});
	}
}
