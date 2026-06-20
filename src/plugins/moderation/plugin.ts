import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { AutomodRuleChecker } from './services/AutomodRuleChecker';
import { GuildAITopicSettingsService } from './services/GuildAITopicSettingsService';
import { GuildSlowmodeSettingsService } from './services/GuildSlowmodeSettingsService';
import { GuildTopicSettingsService } from './services/GuildTopicSettingsService';
import { GuildYouTubeSettingsService } from './services/GuildYouTubeSettingsService';
import { PurgedMessagesCache } from './services/PurgedMessagesCache';
import { SlowmodeManager } from './services/SlowmodeManager';
import { SnipeManager } from './services/SnipeManager';
import { VirusTotalService } from './services/VirusTotalService';
import { YouTubeService } from './services/YouTubeService';
import { moderationPluginPermissions } from './permissions';

export const moderationPluginManifest: JasperPluginManifest = {
	id: 'moderation',
	name: 'Moderation',
	version: '0.1.0',
	description: 'Moderation utilities, automod checks, topics, snipes, and safety tooling.',
	dependencies: ['core', 'guild-config'],
	guildToggleable: true,
	dashboard: {
		configurable: true,
		permissions: moderationPluginPermissions,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'Moderation',
		summary: 'Moderation feature state, safety tooling, slowmode, topics, and logs.'
	}
};

export class ModerationPlugin implements JasperPlugin {
	public readonly manifest = moderationPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ client, container }: JasperPluginContext) {
		const slowmode = new GuildSlowmodeSettingsService(container.database);
		const youtube = new GuildYouTubeSettingsService(container.database);
		const youtubeService = new YouTubeService(client, youtube);

		container.services.moderation = {
			automod: new AutomodRuleChecker(),
			aiTopics: new GuildAITopicSettingsService(container.database),
			purgedMessages: new PurgedMessagesCache(),
			slowmode,
			slowmodeManager: new SlowmodeManager(client, slowmode, container.services.guildConfig!.channels),
			snipe: new SnipeManager(client, {
				pluginPermissions: container.services.guildConfig!.pluginPermissions,
				roles: container.services.guildConfig!.roles
			}),
			topics: new GuildTopicSettingsService(container.database),
			virusTotal: new VirusTotalService(),
			youtube,
			youtubeService
		};
	}

	public start({ container }: JasperPluginContext) {
		container.services.moderation?.youtubeService.start();
	}

	public stop({ container }: JasperPluginContext) {
		container.services.moderation?.youtubeService.stop();
		container.services.moderation?.slowmodeManager.stop();
		container.services.moderation?.snipe.stop();
		container.services.moderation?.purgedMessages.stop();
	}
}
