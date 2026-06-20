import type { Guild } from 'discord.js';
import type { ComponentsV2Options } from '../../core/utils/componentsV2';
import type { ChannelBucketKey, GuildChannelSettingsService } from '../services/GuildChannelSettingsService';
import type { GuildConfigService } from '../services/GuildConfigService';
import type { GuildRoleSettingsService, RoleBucketKey } from '../services/GuildRoleSettingsService';
import type { GuildUserSettingsService, UserBucketKey } from '../services/GuildUserSettingsService';
import {
	renderChannelBucketPanel,
	renderChannelOverview,
	renderConfigHome,
	renderPluginPanel,
	renderRoleBucketPanel,
	renderRoleOverview,
	renderUserBucketPanel,
	renderUserOverview
} from './configComponents';

export async function renderConfigHomeFromServices(args: {
	ownerId: string;
	guildId: string;
	config: GuildConfigService;
	channels: GuildChannelSettingsService;
	roles: GuildRoleSettingsService;
	users: GuildUserSettingsService;
}): Promise<ComponentsV2Options> {
	const [prefix, plugins, channelBuckets, roleBuckets, userBuckets] = await Promise.all([
		args.config.getPrefix(args.guildId),
		args.config.listPluginStates(args.guildId),
		args.channels.getAllBuckets(args.guildId),
		args.roles.getAllBuckets(args.guildId),
		args.users.getAllBuckets(args.guildId)
	]);

	return renderConfigHome({ ownerId: args.ownerId, prefix, plugins, channelBuckets, roleBuckets, userBuckets });
}

export async function renderPluginPanelFromServices(args: {
	ownerId: string;
	guildId: string;
	config: GuildConfigService;
}): Promise<ComponentsV2Options> {
	return renderPluginPanel({ ownerId: args.ownerId, plugins: await args.config.listPluginStates(args.guildId) });
}

export async function renderChannelOverviewFromServices(args: {
	ownerId: string;
	guildId: string;
	channels: GuildChannelSettingsService;
}): Promise<ComponentsV2Options> {
	return renderChannelOverview({ ownerId: args.ownerId, channelBuckets: await args.channels.getAllBuckets(args.guildId) });
}

export async function renderChannelBucketPanelFromServices(args: {
	ownerId: string;
	guildId: string;
	bucket: ChannelBucketKey;
	channels: GuildChannelSettingsService;
	guild: Guild | null;
}): Promise<ComponentsV2Options> {
	return renderChannelBucketPanel({
		ownerId: args.ownerId,
		bucket: args.bucket,
		channels: await args.channels.listBucket(args.guildId, args.bucket),
		guild: args.guild
	});
}

export async function renderRoleOverviewFromServices(args: {
	ownerId: string;
	guildId: string;
	roles: GuildRoleSettingsService;
}): Promise<ComponentsV2Options> {
	return renderRoleOverview({ ownerId: args.ownerId, roleBuckets: await args.roles.getAllBuckets(args.guildId) });
}

export async function renderRoleBucketPanelFromServices(args: {
	ownerId: string;
	guildId: string;
	bucket: RoleBucketKey;
	roles: GuildRoleSettingsService;
	guild: Guild | null;
}): Promise<ComponentsV2Options> {
	return renderRoleBucketPanel({
		ownerId: args.ownerId,
		bucket: args.bucket,
		roles: await args.roles.listBucket(args.guildId, args.bucket),
		guild: args.guild
	});
}

export async function renderUserOverviewFromServices(args: {
	ownerId: string;
	guildId: string;
	users: GuildUserSettingsService;
}): Promise<ComponentsV2Options> {
	return renderUserOverview({ ownerId: args.ownerId, userBuckets: await args.users.getAllBuckets(args.guildId) });
}

export async function renderUserBucketPanelFromServices(args: {
	ownerId: string;
	guildId: string;
	bucket: UserBucketKey;
	users: GuildUserSettingsService;
	guild: Guild | null;
}): Promise<ComponentsV2Options> {
	return renderUserBucketPanel({
		ownerId: args.ownerId,
		bucket: args.bucket,
		users: await args.users.listBucket(args.guildId, args.bucket),
		guild: args.guild
	});
}
