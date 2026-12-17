import type { BasesEntry, MetadataCache } from 'obsidian';
import type { ZkMindMapSettings } from '../settings';
import { getTreeRootId, normalizeZkId } from '../zkParser';
import type { ZkEntry, ZkFields } from './types';

export type FieldSettings = Pick<ZkMindMapSettings, 'zkIdField' | 'zkTitleField' | 'dateCreatedField' | 'delimiters'>;

export function readStringField(frontmatter: unknown, field: string): string {
	if (!frontmatter || typeof frontmatter !== 'object') return '';
	const value: unknown = (frontmatter as Record<string, unknown>)[field];
	return typeof value === 'string' ? value.trim() : '';
}

export function readZkFields(frontmatter: unknown, fileName: string, settings: FieldSettings): ZkFields {
	const date: unknown = frontmatter && typeof frontmatter === 'object'
		? (frontmatter as Record<string, unknown>)[settings.dateCreatedField] : null;
	return {
		id: readStringField(frontmatter, settings.zkIdField),
		title: readStringField(frontmatter, settings.zkTitleField) || fileName,
		dateCreated: typeof date === 'string' ? (date.trim() || null)
			: typeof date === 'number' && Number.isFinite(date) ? date : null,
	};
}

/** Only visits files delivered by Bases, once per file even if groups overlap. */
export function collectZkEntries(
	data: { groupedData: readonly { entries: readonly BasesEntry[] }[] },
	metadata: Pick<MetadataCache, 'getFileCache'>,
	settings: FieldSettings,
): ZkEntry[] {
	const entries = new Map<string, ZkEntry>();
	const visitedPaths = new Set<string>();
	for (const group of data.groupedData) {
		for (const source of group.entries) {
			const file = source.file;
			if (visitedPaths.has(file.path)) continue;
			visitedPaths.add(file.path);
			const fields = readZkFields(metadata.getFileCache(file)?.frontmatter, file.basename, settings);
			if (!fields.id) continue;
			entries.set(file.path, {
				...fields, file, source,
				key: `file:${file.path}`,
				normalizedId: normalizeZkId(fields.id, settings),
				rootId: getTreeRootId(fields.id, settings),
			});
		}
	}
	return [...entries.values()];
}
