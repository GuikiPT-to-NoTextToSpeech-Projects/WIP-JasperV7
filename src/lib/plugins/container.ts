import type { JasperDatabase, JasperDatabasePool } from '../database';
import type { AuditLogService } from '../../plugins/core/services/AuditLogService';
import type { CommandBlacklistService } from '../../plugins/core/services/CommandBlacklistService';
import type { RateLimitService } from '../../plugins/core/services/RateLimitService';
import type { GuildAccessPolicyService } from '../../plugins/guild-config/services/GuildAccessPolicyService';
import type { GuildChannelSettingsService } from '../../plugins/guild-config/services/GuildChannelSettingsService';
import type { GuildConfigService } from '../../plugins/guild-config/services/GuildConfigService';
import type { GuildPluginPermissionSettingsService } from '../../plugins/guild-config/services/GuildPluginPermissionSettingsService';
import type { GuildRoleSettingsService } from '../../plugins/guild-config/services/GuildRoleSettingsService';
import type { GuildUserSettingsService } from '../../plugins/guild-config/services/GuildUserSettingsService';
import type { AutomodRuleChecker } from '../../plugins/moderation/services/AutomodRuleChecker';
import type { GuildAITopicSettingsService } from '../../plugins/moderation/services/GuildAITopicSettingsService';
import type { GuildSlowmodeSettingsService } from '../../plugins/moderation/services/GuildSlowmodeSettingsService';
import type { GuildTopicSettingsService } from '../../plugins/moderation/services/GuildTopicSettingsService';
import type { GuildYouTubeSettingsService } from '../../plugins/moderation/services/GuildYouTubeSettingsService';
import type { PurgedMessagesCache } from '../../plugins/moderation/services/PurgedMessagesCache';
import type { SlowmodeManager } from '../../plugins/moderation/services/SlowmodeManager';
import type { SnipeManager } from '../../plugins/moderation/services/SnipeManager';
import type { VirusTotalService } from '../../plugins/moderation/services/VirusTotalService';
import type { YouTubeService } from '../../plugins/moderation/services/YouTubeService';
import type { ReminderService } from '../../plugins/reminders/services/ReminderService';
import type { StaffTagService } from '../../plugins/staff-tags/services/StaffTagService';
import type { SkullboardService } from '../../plugins/star-embedder/services/SkullboardService';
import type { StickerSentinelSettingsService } from '../../plugins/sticker-sentinel/services/StickerSentinelSettingsService';
import type { GuildSupportSettingsService } from '../../plugins/support/services/GuildSupportSettingsService';
import type { SupportTagService } from '../../plugins/support/services/SupportTagService';
import type { SupportThreadMonitor } from '../../plugins/support/services/SupportThreadMonitor';
import type { SupportThreadService } from '../../plugins/support/services/SupportThreadService';
import type { PluginManager } from './PluginManager';
import type { JasperPluginManifest } from './types';

export interface CoreContainerServices {
	audit: AuditLogService;
	commandBlacklist: CommandBlacklistService;
	rateLimits: RateLimitService;
	listPlugins(): readonly JasperPluginManifest[];
	listPluginStatuses(): ReturnType<PluginManager['listStatuses']>;
}

export interface GuildConfigContainerServices {
	accessPolicy: GuildAccessPolicyService;
	config: GuildConfigService;
	channels: GuildChannelSettingsService;
	pluginPermissions: GuildPluginPermissionSettingsService;
	roles: GuildRoleSettingsService;
	users: GuildUserSettingsService;
}

export interface ReminderContainerServices {
	reminders: ReminderService;
}

export interface ModerationContainerServices {
	automod: AutomodRuleChecker;
	aiTopics: GuildAITopicSettingsService;
	purgedMessages: PurgedMessagesCache;
	slowmode: GuildSlowmodeSettingsService;
	slowmodeManager: SlowmodeManager;
	snipe: SnipeManager;
	topics: GuildTopicSettingsService;
	virusTotal: VirusTotalService;
	youtube: GuildYouTubeSettingsService;
	youtubeService: YouTubeService;
}

export interface SupportContainerServices {
	settings: GuildSupportSettingsService;
	tags: SupportTagService;
	threads: SupportThreadService;
	threadMonitor: SupportThreadMonitor;
}

export interface StaffTagsContainerServices {
	tags: StaffTagService;
}

export interface StarEmbedderContainerServices {
	skullboard: SkullboardService;
}

export interface StickerSentinelContainerServices {
	settings: StickerSentinelSettingsService;
}

export interface JasperContainerServices {
	core?: CoreContainerServices;
	guildConfig?: GuildConfigContainerServices;
	moderation?: ModerationContainerServices;
	reminders?: ReminderContainerServices;
	staffTags?: StaffTagsContainerServices;
	starEmbedder?: StarEmbedderContainerServices;
	stickerSentinel?: StickerSentinelContainerServices;
	support?: SupportContainerServices;
	[pluginId: string]: unknown;
}

declare module '@sapphire/framework' {
	interface Container {
		database: JasperDatabase;
		databasePool: JasperDatabasePool;
		plugins: PluginManager;
		services: JasperContainerServices;
	}
}
