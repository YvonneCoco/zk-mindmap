import type { TestElement } from './dom';

let host: unknown;
export function setHost(app: unknown) { host = app; }

export class Component {
	private callbacks: (() => void)[] = [];
	private children = new Set<Component>();
	private loaded = false;
	load() {
		if (this.loaded) return;
		this.loaded = true;
		this.onload();
		for (const child of this.children) child.load();
	}
	onload() {}
	onunload() {}
	register(callback: () => void) { this.callbacks.push(callback); }
	registerEvent(ref: { off: () => void }) { this.register(ref.off); }
	registerDomEvent(element: TestElement, type: string, callback: (event: any) => void) {
		element.addEventListener(type, callback);
		this.register(() => element.removeEventListener(type, callback));
	}
	addChild<T extends Component>(child: T): T {
		this.children.add(child);
		if (this.loaded) child.load();
		return child;
	}
	removeChild<T extends Component>(child: T): T {
		this.children.delete(child);
		child.unload();
		return child;
	}
	unload() {
		if (!this.loaded) return;
		this.loaded = false;
		this.onunload();
		for (const child of this.children) child.unload();
		this.children.clear();
		for (const callback of this.callbacks.splice(0)) callback();
	}
}
export class BasesView extends Component { app = host; }
export class Plugin extends Component { async saveData(_data: unknown) {} }
export class PluginSettingTab {}
export class Setting {}
export class TFile {}
export function setIcon(element: TestElement, icon: string) { element.setAttribute('data-icon', icon); }
export function setTooltip(element: TestElement, text: string, options?: { classes?: string[] }) {
	element.setAttribute('aria-label', text);
	if (options?.classes) element.setAttribute('data-tooltip-classes', options.classes.join(' '));
}
export class NumberValue {
	constructor(private value: number) {}
	toString() { return String(this.value); }
}
export class DateValue {
	constructor(private value: string | Date) {}
	toString() { return this.value instanceof Date ? this.value.toISOString() : this.value; }
}
export const MarkdownRenderer = {
	async render(this: void, _app: unknown, body: string, element: TestElement, _path: string, _component: Component) {
		element.setText(body);
	},
};
