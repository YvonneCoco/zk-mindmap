type Handler = (event: any) => void;

export class TestElement {
	children: TestElement[] = [];
	shown = true;
	get ownerDocument(): Document { return globalThis.document; }
	isShown(): boolean { return this.shown && (this.parent?.isShown() ?? true); }
	parent: TestElement | null = null;
	textContent = '';
	value = '';
	type = '';
	disabled = false;
	dataset: Record<string, string> = {};
	classes = new Set<string>();
	attributes = new Map<string, string>();
	listeners = new Map<string, Handler[]>();
	style: Record<string, any> = { setProperty: (key: string, value: string) => { this.style[key] = value; } };
	constructor(public tag = 'div') {}
	createEl(tag: string, options: { cls?: string; text?: string; attr?: Record<string, string> } = {}) {
		const child = new TestElement(tag);
		child.textContent = options.text ?? '';
		for (const cls of (options.cls ?? '').split(' ').filter(Boolean)) child.classes.add(cls);
		for (const [name, value] of Object.entries(options.attr ?? {})) child.setAttribute(name, value);
		this.appendChild(child);
		return child;
	}
	createDiv(options: string | { cls?: string; text?: string } = '') {
		return this.createEl('div', typeof options === 'string' ? { cls: options } : options);
	}
	createSpan(options: { cls?: string; text?: string } = {}) { return this.createEl('span', options); }
	appendChild(child: TestElement) { child.parent = this; this.children.push(child); }
	empty() { for (const child of this.children) child.parent = null; this.children = []; this.textContent = ''; }
	remove() { if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
	setText(text: string) { this.textContent = text; }
	setCssStyles(styles: Record<string, string>) { Object.assign(this.style, styles); }
	addClass(cls: string) { this.classes.add(cls); }
	removeClass(cls: string) { this.classes.delete(cls); }
	setAttribute(name: string, value: string) { this.attributes.set(name, value); }
	getAttribute(name: string) { return this.attributes.get(name) ?? null; }
	focus() {}
	contains(target: TestElement) { return this === target || this.find(element => element === target) !== undefined; }
	getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600 }; }
	addEventListener(type: string, callback: Handler) {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), callback]);
	}
	removeEventListener(type: string, callback: Handler) {
		this.listeners.set(type, (this.listeners.get(type) ?? []).filter(handler => handler !== callback));
	}
	emit(type: string, event: Record<string, unknown> = {}) {
		const payload = { target: this, preventDefault() {}, stopPropagation() {}, ...event };
		for (const callback of this.listeners.get(type) ?? []) callback(payload);
		const propertyHandler = (this as unknown as Record<string, unknown>)[`on${type}`];
		if (typeof propertyHandler === 'function') propertyHandler(payload);
	}
	find(predicate: (element: TestElement) => boolean): TestElement | undefined {
		for (const child of this.children) {
			if (predicate(child)) return child;
			const found = child.find(predicate);
			if (found) return found;
		}
		return undefined;
	}
	closest(selector: string): TestElement | null {
		if (selector === 'foreignObject.markmap-foreign' && this.tag === 'foreignObject' && this.classes.has('markmap-foreign')) return this;
		if (selector === '[data-zkkey]' && this.attributes.has('data-zkkey')) return this;
		return this.parent?.closest(selector) ?? null;
	}
	querySelector(selector: string): TestElement | null {
		return selector === 'span[data-zkkey]' ? this.find(child => child.tag === 'span' && child.attributes.has('data-zkkey')) ?? null : null;
	}
}

export function installTestDocument() {
	const previous = globalThis.document;
	const previousObserver = globalThis.ResizeObserver;
	TestResizeObserver.instances.clear();
	globalThis.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver;
	const document = new TestElement('document');
	Object.assign(document, { defaultView: new TestElement('window'), createElementNS: (_ns: string, tag: string) => new TestElement(tag) });
	globalThis.document = document as unknown as Document;
	return () => { globalThis.document = previous; globalThis.ResizeObserver = previousObserver; };
}

export class TestResizeObserver {
	static instances = new Set<TestResizeObserver>();
	constructor(private callback: () => void) { TestResizeObserver.instances.add(this); }
	observe(_element: unknown) {}
	disconnect() { TestResizeObserver.instances.delete(this); }
	static notify() { for (const instance of this.instances) instance.callback(); }
}
