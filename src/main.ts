import { Plugin } from 'obsidian';
import { SettingsChanges } from './ui/settingsChanges';
import { ZkMindMapView, ZK_MINDMAP_VIEW_TYPE } from './zkMindMapView';
import { ZkOverviewView, ZK_OVERVIEW_VIEW_TYPE } from './overview/overviewView';
import { ZkMindMapSettings, DEFAULT_SETTINGS, ZkMindMapSettingTab, normalizeSettings } from './settings';

export default class ZkMindMapPlugin extends Plugin {
	readonly settingsChanges = new SettingsChanges();
	settings: ZkMindMapSettings = DEFAULT_SETTINGS;

	async onload() {
		await this.loadSettings();
		this.addSettingTab(new ZkMindMapSettingTab(this.app, this));
		this.registerBasesView(ZK_OVERVIEW_VIEW_TYPE, {
			name: 'Zettelkasten Overview',
			icon: 'lucide-list-tree',
			factory: (controller, containerEl) => new ZkOverviewView(controller, containerEl, this),
		});
		this.registerBasesView(ZK_MINDMAP_VIEW_TYPE, {
			name: 'Zettelkasten Mindmap',
			icon: 'lucide-git-branch',
			factory: (controller, containerEl) => new ZkMindMapView(controller, containerEl, this),
		});
	}

	async loadSettings() {
		this.settings = normalizeSettings(await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
		this.settingsChanges.notify();
	}
}
