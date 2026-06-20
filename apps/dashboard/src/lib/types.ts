export interface DashboardGuildsResponse {
	guilds: DashboardGuild[];
}

export interface DashboardGuildResponse {
	guild: DashboardGuild;
}

export interface DashboardPluginsResponse {
	plugins: DashboardPlugin[];
}

export interface SupportSettingsResponse {
	settings: SupportSettings;
}

export interface StarEmbedderSettingsResponse {
	settings: StarEmbedderSettings;
	blacklist: StarEmbedderBlacklistEntry[];
}

export interface StickerSentinelSettingsResponse {
	settings: StickerSentinelSettings;
}

export interface SupportTagsResponse {
	tags: SupportTag[];
}

export interface SupportTagResponse {
	tag: SupportTag;
}

export interface StaffTagsResponse {
	tags: StaffTag[];
}

export interface StaffTagResponse {
	tag: StaffTag;
	pluginEnabled?: boolean;
}

export interface DashboardResolveUsersResponse {
	users: DashboardUser[];
	missingIds: string[];
}

export interface DashboardGuild {
	id: string;
	name: string;
	iconUrl: string | null;
	bannerUrl: string | null;
	memberCount: number;
	ownerId: string;
	permissions: {
		manageGuild: boolean;
		canManageDashboard: boolean;
		matched: Record<string, unknown> | null;
	};
	settings?: {
		prefix: string | null;
		defaultPrefix: string;
		effectivePrefix: string;
	};
	bot?: {
		id: string;
		name: string;
		nickname: string | null;
		displayName: string;
		avatarUrl: string;
		bannerUrl: string | null;
	} | null;
	channels?: DashboardChannel[];
	roles?: DashboardRole[];
	users?: DashboardUser[];
}

export interface DashboardChannel {
	id: string;
	name: string;
	type: number;
	parentId: string | null;
	position: number;
	selectable: boolean;
}

export interface DashboardRole {
	id: string;
	name: string;
	color: string;
	position: number;
	iconUrl: string | null;
	unicodeEmoji: string | null;
}

export interface DashboardUser {
	id: string;
	label: string;
	avatarUrl: string | null;
}

export interface DashboardPlugin {
	id: string;
	name: string;
	description: string;
	version: string;
	dependencies: string[];
	guildToggleable: boolean;
	enabled: boolean;
	status: {
		state: string;
		lastError: string | null;
		lastTransitionAt: string;
	} | null;
	dashboard: {
		configurable: boolean;
		permissionGroups: DashboardPluginPermissionGroup[];
		navLabel: string;
		summary: string;
	};
	permissions: {
		canRead: boolean;
		canConfigure: boolean;
		canToggle: boolean;
		allowed: string[];
	};
}

export interface DashboardPluginPermissionGroup {
	key: string;
	label: string;
	description: string | null;
	commandNames: string[];
	configured: boolean;
	scope: {
		roles: boolean;
		users: boolean;
		channels: boolean;
		manageGuild: boolean;
		unconfiguredChannels: boolean;
	};
	roles: string[];
	users: string[];
	channels: string[];
	allowManageGuild: boolean;
	allowUnconfiguredChannels: boolean;
}

export interface DashboardPluginPermissionGroupUpdate {
	roles: string[];
	users: string[];
	channels: string[];
	allowManageGuild: boolean;
	allowUnconfiguredChannels: boolean;
}

export interface SupportSettings {
	guildId: string;
	supportForumChannelId: string | null;
	resolvedTagId: string | null;
	waitingForUpdateTagId: string | null;
	inactivityReminderMinutes: number;
	autoCloseMinutes: number;
	createdAt: string;
	updatedAt: string;
}

export interface StarEmbedderSettings {
	guildId: string;
	skullboardChannelId: string | null;
	skullThreshold: number;
	skullEmoji: string;
	createdAt: string;
	updatedAt: string;
}

export interface StarEmbedderBlacklistEntry {
	id: number;
	guildId: string;
	entryId: string;
	type: 'channel' | 'category';
	createdAt: string;
	updatedAt: string;
}

export interface StickerSentinelSettings {
	guildId: string;
	logChannelId: string | null;
	alertMention: string | null;
	deleteMessages: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface SupportTag {
	id: number;
	guildId: string;
	name: string;
	title: string | null;
	content: string;
	footer: string | null;
	imageUrl: string | null;
	messageData: SupportTagMessageData;
	uses: number;
	lastUsedAt: string | null;
	createdBy: string;
	updatedBy: string;
	createdAt: string;
	updatedAt: string;
}

export interface StaffTag {
	id: number;
	guildId: string;
	name: string;
	title: string | null;
	content: string;
	footer: string | null;
	imageUrl: string | null;
	messageData: SupportTagMessageData;
	uses: number;
	lastUsedAt: string | null;
	createdBy: string;
	updatedBy: string;
	createdAt: string;
	updatedAt: string;
}

export interface SupportTagMessageData {
	version?: 1;
	content?: string | null;
	embeds?: SupportTagEmbed[];
	components?: unknown[];
	flags?: number;
	allowedMentions?: {
		parse?: ('roles' | 'users' | 'everyone')[];
		users?: string[];
		roles?: string[];
		repliedUser?: boolean;
	};
}

export interface SupportTagEmbed {
	title?: string;
	description?: string;
	url?: string;
	timestamp?: string;
	color?: number;
	author?: { name: string; url?: string; icon_url?: string };
	image?: { url: string };
	thumbnail?: { url: string };
	footer?: { text: string; icon_url?: string };
	fields?: { name: string; value: string; inline?: boolean }[];
}
