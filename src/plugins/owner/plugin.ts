import type { JasperPlugin, JasperPluginManifest } from '../../lib/plugins/types';

export const ownerPluginManifest: JasperPluginManifest = {
	id: 'owner',
	name: 'Owner',
	version: '0.1.0',
	description: 'Owner-only operational commands.',
	dependencies: ['core'],
	guildToggleable: false,
	dashboard: {
		configurable: false,
		navLabel: 'Owner',
		summary: 'Owner-only operational tools are intentionally not configurable from guild dashboards.'
	}
};

export class OwnerPlugin implements JasperPlugin {
	public readonly manifest = ownerPluginManifest;

	public constructor(public readonly rootPath: string) {}
}
