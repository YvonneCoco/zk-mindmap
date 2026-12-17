/** Settings notifications stay local to the plugin; views unsubscribe on unload. */
export class SettingsChanges {
	private listeners = new Set<() => void>();
	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}
	notify(): void {
		for (const listener of this.listeners) listener();
	}
}
