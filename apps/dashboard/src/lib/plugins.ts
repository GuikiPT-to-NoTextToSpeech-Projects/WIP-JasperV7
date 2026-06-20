import type { DashboardPlugin } from '@/lib/types';

const INFRASTRUCTURE_PLUGIN_IDS = new Set(['core', 'guild-config', 'owner', 'sentry']);

export function isServerPlugin(plugin: DashboardPlugin) {
	if (INFRASTRUCTURE_PLUGIN_IDS.has(plugin.id)) return false;
	return plugin.guildToggleable || plugin.dashboard.configurable;
}

export function getServerPlugins(plugins: DashboardPlugin[]) {
	return plugins.filter(isServerPlugin);
}

export function hasPluginCapability(plugin: DashboardPlugin, capability: string) {
	return plugin.permissions.allowed.includes(capability);
}

export function hasAnyPluginCapability(plugin: DashboardPlugin, capabilities: readonly string[]) {
	return capabilities.some((capability) => hasPluginCapability(plugin, capability));
}
