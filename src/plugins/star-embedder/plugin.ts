import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { starEmbedderPluginPermissions } from './permissions';
import { SkullboardService } from './services/SkullboardService';

export const starEmbedderPluginManifest: JasperPluginManifest = {
	id: 'star-embedder',
	name: 'StarEmbedder',
	version: '0.1.0',
	description: 'Skullboard reactions and Discord message render reposting.',
	dependencies: ['core', 'guild-config'],
	guildToggleable: true,
	dashboard: {
		configurable: true,
		permissions: starEmbedderPluginPermissions,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'StarEmbedder',
		summary: 'Skullboard configuration, reaction tracking, blacklist controls, and dashboard-backed message rendering.'
	}
};

export class StarEmbedderPlugin implements JasperPlugin {
	public readonly manifest = starEmbedderPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ client, container }: JasperPluginContext) {
		container.services.starEmbedder = {
			skullboard: new SkullboardService(client, container.database)
		};
	}
}
