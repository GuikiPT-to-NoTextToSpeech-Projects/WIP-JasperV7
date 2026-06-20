import {
	ComponentType,
	SeparatorSpacingSize,
	type APIActionRowComponent,
	type APIComponentInContainer,
	type APIComponentInMessageActionRow,
	type Guild
} from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import type { ComponentsV2Options } from '../../core/utils/componentsV2';
import { channelBucketKeys, type ChannelBucketKey } from '../services/GuildChannelSettingsService';
import type { PluginState } from '../services/GuildConfigService';
import { roleBucketKeys, type RoleBucketKey } from '../services/GuildRoleSettingsService';
import { userBucketKeys, type UserBucketKey } from '../services/GuildUserSettingsService';
import { configCustomIds } from './configCustomIds';

const channelBucketLabels: Record<ChannelBucketKey, string> = {
	allowedSnipeChannels: 'Allowed snipe channels',
	allowedTagChannels: 'Allowed tag channels',
	automaticSlowmodeChannels: 'Automatic slowmode channels'
};

const roleBucketLabels: Record<RoleBucketKey, string> = {
	allowedAdminRoles: 'Admin roles',
	allowedStaffRoles: 'Staff roles',
	allowedTagAdminRoles: 'Tag admin roles',
	allowedTagRoles: 'Tag roles',
	ignoredSnipedRoles: 'Ignored snipe roles',
	supportRoles: 'Support roles'
};

const userBucketLabels: Record<UserBucketKey, string> = {
	allowedAdminUsers: 'Admin users',
	allowedStaffUsers: 'Staff users',
	allowedTagAdminUsers: 'Tag admin users',
	allowedTagUsers: 'Tag users',
	ignoredSnipedUsers: 'Ignored snipe users',
	supportUsers: 'Support users'
};

export function renderConfigHome(args: {
	ownerId: string;
	prefix: string | null;
	plugins: readonly PluginState[];
	channelBuckets: Record<ChannelBucketKey, string[]>;
	roleBuckets: Record<RoleBucketKey, string[]>;
	userBuckets: Record<UserBucketKey, string[]>;
}): ComponentsV2Options {
	return {
		title: 'Config',
		description: 'Server configuration panel.',
		blocks: [
			{ type: 'text', content: `Prefix: \`${args.prefix ?? DefaultPrefix}\`` },
			{ type: 'text', content: `Plugins: ${args.plugins.filter((plugin) => plugin.guildToggleable && plugin.enabled).length} enabled` },
			{ type: 'text', content: `Roles: ${countBucketItems(args.roleBuckets)} configured role(s)` },
			{ type: 'text', content: `Channels: ${countBucketItems(args.channelBuckets)} configured channel(s)` },
			{ type: 'text', content: `Users: ${countBucketItems(args.userBuckets)} configured user(s)` },
			{ type: 'separator', spacing: SeparatorSpacingSize.Small }
		],
		containerComponents: [createSectionSelect(args.ownerId)]
	};
}

export function renderPluginPanel(args: { ownerId: string; plugins: readonly PluginState[] }): ComponentsV2Options {
	const lines =
		args.plugins.length > 0
			? args.plugins.map((plugin) => `**${plugin.name}**\n\`${plugin.id}\` - ${plugin.enabled ? 'enabled' : 'disabled'}`)
			: ['No guild-toggleable plugins are registered.'];

	return {
		title: 'Plugins',
		description: 'Select a guild-toggleable plugin to enable or disable it.',
		lines,
		containerComponents: [createPluginToggleSelect(args.ownerId, args.plugins), createSectionSelect(args.ownerId)]
	};
}

export function renderChannelOverview(args: { ownerId: string; channelBuckets: Record<ChannelBucketKey, string[]> }): ComponentsV2Options {
	return {
		title: 'Channel Buckets',
		description: 'Pick a bucket, then add or remove channels with select menus.',
		lines: channelBucketKeys.map((bucket) => `**${channelBucketLabels[bucket]}**\n${args.channelBuckets[bucket].length} channel(s)`),
		containerComponents: [createChannelBucketSelect(args.ownerId), createSectionSelect(args.ownerId)]
	};
}

export function renderChannelBucketPanel(args: {
	ownerId: string;
	bucket: ChannelBucketKey;
	channels: readonly string[];
	guild: Guild | null;
}): ComponentsV2Options {
	const channelLines = args.channels.length > 0 ? args.channels.map((channelId) => `- <#${channelId}>`) : ['No channels configured.'];
	const controls: APIComponentInContainer[] = [createChannelAddSelect(args.ownerId, args.bucket)];

	const removeSelect = createChannelRemoveSelect(args.ownerId, args.bucket, args.channels, args.guild);
	if (removeSelect) controls.push(removeSelect);
	controls.push(createChannelBucketSelect(args.ownerId), createSectionSelect(args.ownerId));

	return {
		title: channelBucketLabels[args.bucket],
		description: 'Use the channel selector to add channels. Use the remove menu when channels exist.',
		lines: channelLines,
		containerComponents: controls
	};
}

export function renderRoleOverview(args: { ownerId: string; roleBuckets: Record<RoleBucketKey, string[]> }): ComponentsV2Options {
	return {
		title: 'Role Buckets',
		description: 'Pick a bucket, then add or remove roles with select menus.',
		lines: roleBucketKeys.map((bucket) => `**${roleBucketLabels[bucket]}**\n${args.roleBuckets[bucket].length} role(s)`),
		containerComponents: [createRoleBucketSelect(args.ownerId), createSectionSelect(args.ownerId)]
	};
}

export function renderRoleBucketPanel(args: {
	ownerId: string;
	bucket: RoleBucketKey;
	roles: readonly string[];
	guild: Guild | null;
}): ComponentsV2Options {
	const roleLines = args.roles.length > 0 ? args.roles.map((roleId) => `- <@&${roleId}>`) : ['No roles configured.'];
	const controls: APIComponentInContainer[] = [createRoleAddSelect(args.ownerId, args.bucket)];

	const removeSelect = createRoleRemoveSelect(args.ownerId, args.bucket, args.roles, args.guild);
	if (removeSelect) controls.push(removeSelect);
	controls.push(createRoleBucketSelect(args.ownerId), createSectionSelect(args.ownerId));

	return {
		title: roleBucketLabels[args.bucket],
		description: 'Use the role selector to add roles. Use the remove menu when roles exist.',
		lines: roleLines,
		containerComponents: controls
	};
}

export function renderUserOverview(args: { ownerId: string; userBuckets: Record<UserBucketKey, string[]> }): ComponentsV2Options {
	return {
		title: 'User Buckets',
		description: 'Pick a bucket, then add or remove users with select menus.',
		lines: userBucketKeys.map((bucket) => `**${userBucketLabels[bucket]}**\n${args.userBuckets[bucket].length} user(s)`),
		containerComponents: [createUserBucketSelect(args.ownerId), createSectionSelect(args.ownerId)]
	};
}

export function renderUserBucketPanel(args: {
	ownerId: string;
	bucket: UserBucketKey;
	users: readonly string[];
	guild: Guild | null;
}): ComponentsV2Options {
	const userLines = args.users.length > 0 ? args.users.map((userId) => `- <@${userId}>`) : ['No users configured.'];
	const controls: APIComponentInContainer[] = [createUserAddSelect(args.ownerId, args.bucket)];

	const removeSelect = createUserRemoveSelect(args.ownerId, args.bucket, args.users, args.guild);
	if (removeSelect) controls.push(removeSelect);
	controls.push(createUserBucketSelect(args.ownerId), createSectionSelect(args.ownerId));

	return {
		title: userBucketLabels[args.bucket],
		description: 'Use the user selector to add users. Use the remove menu when users exist.',
		lines: userLines,
		containerComponents: controls
	};
}

export function getChannelBucketLabel(bucket: ChannelBucketKey) {
	return channelBucketLabels[bucket];
}

export function getRoleBucketLabel(bucket: RoleBucketKey) {
	return roleBucketLabels[bucket];
}

export function getUserBucketLabel(bucket: UserBucketKey) {
	return userBucketLabels[bucket];
}

function createSectionSelect(ownerId: string): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.section(ownerId),
		placeholder: 'Open config area',
		min_values: 1,
		max_values: 1,
		options: [
			{ label: 'Overview', value: 'overview', description: 'Show the configuration summary' },
			{ label: 'Plugins', value: 'plugins', description: 'Enable or disable plugin modules' },
			{ label: 'Role buckets', value: 'roles', description: 'Manage access-control roles' },
			{ label: 'Channel buckets', value: 'channels', description: 'Manage configured channels' },
			{ label: 'User buckets', value: 'users', description: 'Manage configured users' }
		]
	});
}

function createPluginToggleSelect(ownerId: string, plugins: readonly PluginState[]): APIActionRowComponent<APIComponentInMessageActionRow> {
	const options = plugins
		.filter((plugin) => plugin.guildToggleable)
		.slice(0, 25)
		.map((plugin) => ({
			label: plugin.name.slice(0, 100),
			value: plugin.id,
			description: `${plugin.enabled ? 'Enabled' : 'Disabled'} - ${plugin.version}`.slice(0, 100)
		}));

	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.pluginToggle(ownerId),
		placeholder: options.length > 0 ? 'Toggle a plugin' : 'No guild-toggleable plugins',
		min_values: 1,
		max_values: 1,
		disabled: options.length === 0,
		options: options.length > 0 ? options : [{ label: 'No plugins', value: 'none' }]
	});
}

function createChannelBucketSelect(ownerId: string): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.channelBucket(ownerId),
		placeholder: 'Open channel bucket',
		min_values: 1,
		max_values: 1,
		options: channelBucketKeys.map((bucket) => ({ label: channelBucketLabels[bucket], value: bucket }))
	});
}

function createChannelAddSelect(ownerId: string, bucket: ChannelBucketKey): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.ChannelSelect,
		custom_id: configCustomIds.channelAdd(ownerId, bucket),
		placeholder: `Add channels to ${channelBucketLabels[bucket]}`,
		min_values: 1,
		max_values: 10
	});
}

function createChannelRemoveSelect(
	ownerId: string,
	bucket: ChannelBucketKey,
	channels: readonly string[],
	guild: Guild | null
): APIActionRowComponent<APIComponentInMessageActionRow> | null {
	if (channels.length === 0) return null;

	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.channelRemove(ownerId, bucket),
		placeholder: `Remove channels from ${channelBucketLabels[bucket]}`,
		min_values: 1,
		max_values: Math.min(channels.length, 25),
		options: channels.slice(0, 25).map((channelId) => ({
			label: (guild?.channels.cache.get(channelId)?.name ?? channelId).slice(0, 100),
			value: channelId,
			description: channelId
		}))
	});
}

function createRoleBucketSelect(ownerId: string): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.roleBucket(ownerId),
		placeholder: 'Open role bucket',
		min_values: 1,
		max_values: 1,
		options: roleBucketKeys.map((bucket) => ({ label: roleBucketLabels[bucket], value: bucket }))
	});
}

function createRoleAddSelect(ownerId: string, bucket: RoleBucketKey): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.RoleSelect,
		custom_id: configCustomIds.roleAdd(ownerId, bucket),
		placeholder: `Add roles to ${roleBucketLabels[bucket]}`,
		min_values: 1,
		max_values: 10
	});
}

function createRoleRemoveSelect(
	ownerId: string,
	bucket: RoleBucketKey,
	roles: readonly string[],
	guild: Guild | null
): APIActionRowComponent<APIComponentInMessageActionRow> | null {
	if (roles.length === 0) return null;

	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.roleRemove(ownerId, bucket),
		placeholder: `Remove roles from ${roleBucketLabels[bucket]}`,
		min_values: 1,
		max_values: Math.min(roles.length, 25),
		options: roles.slice(0, 25).map((roleId) => ({
			label: (guild?.roles.cache.get(roleId)?.name ?? roleId).slice(0, 100),
			value: roleId,
			description: roleId
		}))
	});
}

function createUserBucketSelect(ownerId: string): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.userBucket(ownerId),
		placeholder: 'Open user bucket',
		min_values: 1,
		max_values: 1,
		options: userBucketKeys.map((bucket) => ({ label: userBucketLabels[bucket], value: bucket }))
	});
}

function createUserAddSelect(ownerId: string, bucket: UserBucketKey): APIActionRowComponent<APIComponentInMessageActionRow> {
	return createActionRow({
		type: ComponentType.UserSelect,
		custom_id: configCustomIds.userAdd(ownerId, bucket),
		placeholder: `Add users to ${userBucketLabels[bucket]}`,
		min_values: 1,
		max_values: 10
	});
}

function createUserRemoveSelect(
	ownerId: string,
	bucket: UserBucketKey,
	users: readonly string[],
	guild: Guild | null
): APIActionRowComponent<APIComponentInMessageActionRow> | null {
	if (users.length === 0) return null;

	return createActionRow({
		type: ComponentType.StringSelect,
		custom_id: configCustomIds.userRemove(ownerId, bucket),
		placeholder: `Remove users from ${userBucketLabels[bucket]}`,
		min_values: 1,
		max_values: Math.min(users.length, 25),
		options: users.slice(0, 25).map((userId) => ({
			label: (guild?.members.cache.get(userId)?.displayName ?? guild?.client.users.cache.get(userId)?.username ?? userId).slice(0, 100),
			value: userId,
			description: userId
		}))
	});
}

function createActionRow(component: APIComponentInMessageActionRow): APIActionRowComponent<APIComponentInMessageActionRow> {
	return {
		type: ComponentType.ActionRow,
		components: [component]
	};
}

function countBucketItems(buckets: Record<string, readonly string[]>) {
	return Object.values(buckets).reduce((total, items) => total + items.length, 0);
}
