import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { GuildAccessPolicyService } from './services/GuildAccessPolicyService';
import { GuildChannelSettingsService } from './services/GuildChannelSettingsService';
import { GuildConfigService } from './services/GuildConfigService';
import { GuildPluginPermissionSettingsService } from './services/GuildPluginPermissionSettingsService';
import { GuildRoleSettingsService } from './services/GuildRoleSettingsService';
import { GuildUserSettingsService } from './services/GuildUserSettingsService';

export const guildConfigPluginManifest = {
	id: 'guild-config',
	name: 'Guild Config',
	description: 'Guild metadata, prefixes, and future plugin enablement state.',
	version: '0.1.0',
	guildToggleable: false,
	dashboard: {
		configurable: true,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'Guild Config',
		summary: 'Prefixes, bot profile settings, and guild-level plugin state.'
	},
	dependencies: ['core']
} satisfies JasperPluginManifest;

export class GuildConfigPlugin implements JasperPlugin {
	public readonly manifest = guildConfigPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ container, manager }: JasperPluginContext) {
		const channels = new GuildChannelSettingsService(container.database);
		const roles = new GuildRoleSettingsService(container.database);
		const users = new GuildUserSettingsService(container.database);

		container.services.guildConfig = {
			accessPolicy: new GuildAccessPolicyService({ channels, roles, users }),
			config: new GuildConfigService(container.database, manager),
			channels,
			pluginPermissions: new GuildPluginPermissionSettingsService(container.database),
			roles,
			users
		};
	}
}
