import type { BasesPropertyId, Value } from 'obsidian';
import type { TreeIndex } from '../tree/types';
import { parseConfiguredDate } from './configuredDate';

export interface OverviewRow {
	fileName: string;
	filePath: string;
	zkId: string;
	notesNum: number;
	dateCreated: string;
	dateCreatedTimestamp: number | null;
	isVirtual: boolean;
	baseProperties: Map<BasesPropertyId, string>;
	basePropertySortValues: Map<BasesPropertyId, OverviewSortValue | null>;
}

export interface OverviewSortValue {
	type: 'text' | 'number' | 'date';
	value: string | number;
}

function getSortValue(value: Value | null): OverviewSortValue | null {
	if (!value) return null;
	const label = value.toString();
	const valueType = (value.constructor as { name?: string }).name;
	if (valueType === 'NumberValue') {
		const number = Number(label);
		return Number.isFinite(number) ? { type: 'number', value: number } : null;
	}
	if (valueType === 'DateValue') {
		const timestamp = Date.parse(label);
		return Number.isFinite(timestamp) ? { type: 'date', value: timestamp } : null;
	}
	return label ? { type: 'text', value: label } : null;
}

export function createOverviewRows(index: TreeIndex, properties: BasesPropertyId[], dateFormat: string): OverviewRow[] {
	const rows: OverviewRow[] = [];
	for (const tree of index.trees.values()) {
		const dates = tree.entries
			.map(entry => parseConfiguredDate(entry.dateCreated, dateFormat))
			.filter((date): date is NonNullable<typeof date> => date !== null)
			.sort((a, b) => a.timestamp - b.timestamp);
		// Retain all duplicate root files as rows, each with its own source properties.
		for (const key of tree.rootKeys) {
			const node = index.nodes.get(key)!;
			const entry = node.entry;
			const baseProperties = new Map<BasesPropertyId, string>();
			const basePropertySortValues = new Map<BasesPropertyId, OverviewSortValue | null>();
			for (const property of properties) {
				const value = entry?.source.getValue(property) ?? null;
				baseProperties.set(property, value?.toString() || '—');
				basePropertySortValues.set(property, getSortValue(value));
			}
			rows.push({
				fileName: entry?.file.basename ?? tree.rootId,
				filePath: entry?.file.path ?? '', zkId: tree.rootId,
				notesNum: tree.noteCount, dateCreated: dates[0]?.label ?? '—',
				dateCreatedTimestamp: dates[0]?.timestamp ?? null,
				isVirtual: node.virtual, baseProperties, basePropertySortValues,
			});
		}
	}
	return rows;
}
