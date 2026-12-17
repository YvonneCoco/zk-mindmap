export interface MindmapRange {
	focusKey: string | null;
	before: number;
	after: number;
}

export class MindmapState {
	readonly applied: MindmapRange;
	readonly pending: MindmapRange;

	constructor(before: number, after: number) {
		this.applied = { focusKey: null, before, after };
		this.pending = { focusKey: null, before, after };
	}

	select(focusKey: string, before: number, after: number): void {
		Object.assign(this.pending, { focusKey, before, after });
	}

	setBefore(value: number): void { this.pending.before = value; }
	setAfter(value: number): void { this.pending.after = value; }
	clearPendingFocus(): void { this.pending.focusKey = null; }
	apply(): void { Object.assign(this.applied, this.pending); }

	fullTree(): void {
		this.pending.focusKey = null;
		this.applied.focusKey = null;
	}

	removeMissing(validKeys: ReadonlySet<string>): void {
		if (this.applied.focusKey && !validKeys.has(this.applied.focusKey)) this.applied.focusKey = null;
		if (this.pending.focusKey && !validKeys.has(this.pending.focusKey)) this.pending.focusKey = null;
	}
}
