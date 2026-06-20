import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { GuildSupportSettingsService } from './services/GuildSupportSettingsService';
import { SupportTagService } from './services/SupportTagService';
import { SupportThreadMonitor } from './services/SupportThreadMonitor';
import { SupportThreadService } from './services/SupportThreadService';
import { supportPluginPermissions } from './permissions';

export const supportPluginManifest: JasperPluginManifest = {
	id: 'support',
	name: 'Support',
	version: '0.1.0',
	description: 'Support thread workflows, support tags, and resolution helpers.',
	dependencies: ['core', 'guild-config'],
	guildToggleable: true,
	dashboard: {
		configurable: true,
		permissions: supportPluginPermissions,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'Support',
		summary: 'Support forums, support tags, inactivity reminders, and auto-close settings.'
	}
};

export class SupportPlugin implements JasperPlugin {
	public readonly manifest = supportPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ client, container }: JasperPluginContext) {
		const settings = new GuildSupportSettingsService(container.database);
		const threads = new SupportThreadService(container.database);

		container.services.support = {
			settings,
			tags: new SupportTagService(container.database),
			threads,
			threadMonitor: new SupportThreadMonitor(client, settings, threads)
		};
	}

	public start({ container }: JasperPluginContext) {
		container.services.support?.threadMonitor.start();
	}

	public stop({ container }: JasperPluginContext) {
		container.services.support?.threadMonitor.stop();
	}
}
