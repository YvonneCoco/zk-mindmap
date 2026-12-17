import { NumberValue, TFile, type BasesEntry, type MetadataCache, type Value } from 'obsidian';
import type { ZkMindMapSettings } from '../../src/settings';
import { collectZkEntries } from '../../src/tree/entries';
import { buildTreeIndex } from '../../src/tree/treeIndex';

export const settings: ZkMindMapSettings = {
	zkIdField: 'zettelkasten', zkTitleField: 'zettelkastenTitle', dateCreatedField: 'dateCreated',
	delimiters: '/,.', dateFormat: 'YYYYMMDDHHmm',
	nodeDisplayFields: ['zkId'], tooltipFields: ['zkTitle'], defaultExpandFrom: 999, defaultLayer: 3,
	showInnerLinks: true, showOuterLinks: true,
	toolbarPosition: 'auto',
	colorRoot: '#123456', colorVirtual: '#999999', colorError: '#ff0000', colorNormal: '#222222', colorSelected: '#00ff00',
};

export function makeFixture(rows: { path: string; fm?: Record<string, unknown> }[], config = settings) {
	const files = rows.map(row => Object.assign(new TFile(), {
		path: row.path, basename: row.path.split('/').at(-1)!.replace(/\.md$/, ''), extension: 'md',
	}));
	const entries: BasesEntry[] = files.map((file, i) => ({
		file,
		getValue: (property) => {
			const value = rows[i]?.fm?.[property.replace(/^note\./, '')];
			if (typeof value === 'number') return new NumberValue(value);
			if (value instanceof Date) return {
				constructor: { name: 'DateValue' },
				toString: () => value.toISOString(),
			} as unknown as Value;
			if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') return null;
			return { toString: () => String(value) } as ReturnType<BasesEntry['getValue']>;
		},
	}));
	const reads: string[] = [];
	const metadata = {
		getFileCache(file: TFile) {
			reads.push(file.path);
			return { frontmatter: rows[files.indexOf(file)]?.fm };
		},
	} as Pick<MetadataCache, 'getFileCache'>;
	const data = { groupedData: [{ entries }] };
	return { files, entries, metadata, reads, data, index: () => buildTreeIndex(collectZkEntries(data, metadata, config), config) };
}
