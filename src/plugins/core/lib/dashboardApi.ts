import type { Container } from '@sapphire/framework';
import type { Route } from '@sapphire/plugin-api';
import { ChannelType, PermissionFlagsBits, type Guild, type GuildBasedChannel, type GuildMember } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import type { JasperPluginManifest } from '../../../lib/plugins/types';
import type { PluginLifecycleStatus } from '../../../lib/plugins/PluginManager';
import type { GuildAccessPolicy, GuildAccessPolicyResult } from '../../guild-config/services/GuildAccessPolicyService';

export interface DashboardActor {
	userId: string;
}

export interface DashboardGuildAccess {
	guild: Guild;
	member: GuildMember;
	memberRoleIds: string[];
	hasManageGuild: boolean;
	result: GuildAccessPolicyResult;
}

interface DashboardPluginAccess {
	canRead: boolean;
	canConfigure: boolean;
	canToggle: boolean;
	allowedPermissionKeys: string[];
}

export const dashboardAdminPolicy: GuildAccessPolicy = {
	allowManageGuild: true
};

export function authenticateDashboardRequest(request: Route.Request, response: Route.Response): DashboardActor | null {
	const expectedToken = process.env.DASHBOARD_API_TOKEN?.trim();
	if (!expectedToken) {
		response.status(503).json({ error: 'Dashboard API is not configured.' });
		return null;
	}

	const token = getBearerToken(request.headers.authorization) ?? getHeaderValue(request.headers['x-dashboard-token']);
	if (token !== expectedToken) {
		response.unauthorized({ error: 'Unauthorized dashboard request.' });
		return null;
	}

	const userId = getHeaderValue(request.headers['x-dashboard-user-id']);
	if (!isSnowflake(userId)) {
		response.unauthorized({ error: 'Missing dashboard user.' });
		return null;
	}

	return { userId };
}

export async function requireDashboardGuildAccess(
	container: Container,
	actor: DashboardActor,
	guildId: string,
	response: Route.Response,
	policy: GuildAccessPolicy = dashboardAdminPolicy
): Promise<DashboardGuildAccess | null> {
	if (!isSnowflake(guildId)) {
		response.badRequest({ error: 'Invalid guild id.' });
		return null;
	}

	const access = await getDashboardGuildAccess(container, actor, guildId, policy);
	if (!access) {
		response.notFound({ error: 'Guild was not found or the user is not a member.' });
		return null;
	}

	if (!access.result.allowed) {
		response.forbidden({ error: 'You do not have permission to manage this guild.' });
		return null;
	}

	return access;
}

export async function requireAnyDashboardGuildAccess(
	container: Container,
	actor: DashboardActor,
	guildId: string,
	response: Route.Response
): Promise<DashboardGuildAccess | null> {
	if (!isSnowflake(guildId)) {
		response.badRequest({ error: 'Invalid guild id.' });
		return null;
	}

	const access = await getDashboardGuildAccess(container, actor, guildId);
	if (!access) {
		response.notFound({ error: 'Guild was not found or the user is not a member.' });
		return null;
	}

	if (!access.result.allowed && !(await hasAnyDashboardPluginAccess(container, guildId, access))) {
		response.forbidden({ error: 'You do not have permission to access this guild dashboard.' });
		return null;
	}

	return access;
}

export async function requireDashboardPluginAccess(
	container: Container,
	actor: DashboardActor,
	guildId: string,
	response: Route.Response,
	pluginId: string,
	mode: 'read' | 'write'
): Promise<DashboardGuildAccess | null> {
	const manifest = container.plugins.get(pluginId)?.manifest;
	if (!manifest) {
		response.notFound({ error: 'Plugin was not found.' });
		return null;
	}

	const policy = mode === 'write' ? manifest.dashboard?.writePolicy : manifest.dashboard?.readPolicy;
	return requireDashboardGuildAccess(container, actor, guildId, response, policy ?? dashboardAdminPolicy);
}

export async function requireDashboardPluginPermission(
	container: Container,
	actor: DashboardActor,
	guildId: string,
	response: Route.Response,
	pluginId: string,
	permissionKey: string
): Promise<DashboardGuildAccess | null> {
	const manifest = container.plugins.get(pluginId)?.manifest;
	if (!manifest) {
		response.notFound({ error: 'Plugin was not found.' });
		return null;
	}

	const permission = manifest.dashboard?.permissions?.find((entry) => entry.key === permissionKey);
	if (!permission) {
		response.notFound({ error: 'Plugin permission was not found.' });
		return null;
	}

	const policy = await container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
		guildId,
		pluginId,
		permissionKey,
		permission.defaultPolicy
	);

	return requireDashboardGuildAccess(container, actor, guildId, response, policy);
}

export function consumeDashboardRateLimit(
	container: Container,
	response: Route.Response,
	input: { bucket: string; key: string; limit: number; windowMs: number }
) {
	const rateLimits = container.services.core?.rateLimits;
	if (!rateLimits) return true;

	const result = rateLimits.consume(input);
	if (!result.allowed) {
		response.status(429).json({
			error: `Too many dashboard requests. Try again in ${Math.ceil(result.retryAfterMs / 1000)} second(s).`,
			retryAfterSeconds: Math.ceil(result.retryAfterMs / 1000)
		});
		return false;
	}

	return true;
}

export async function getDashboardGuildAccess(
	container: Container,
	actor: DashboardActor,
	guildId: string,
	policy: GuildAccessPolicy = dashboardAdminPolicy
): Promise<DashboardGuildAccess | null> {
	const guild = container.client.guilds.cache.get(guildId) ?? (await container.client.guilds.fetch(guildId).catch(() => null));
	if (!guild) return null;

	const member = guild.members.cache.get(actor.userId) ?? (await guild.members.fetch(actor.userId).catch(() => null));
	if (!member) return null;

	const hasManageGuild = member.permissions.has(PermissionFlagsBits.ManageGuild);
	const memberRoleIds = [...member.roles.cache.keys()].filter((roleId) => roleId !== guild.id);
	const result = await container.services.guildConfig!.accessPolicy.canUseFeature({
		guildId,
		userId: actor.userId,
		memberRoleIds,
		hasManageGuild,
		policy
	});

	return { guild, member, memberRoleIds, hasManageGuild, result };
}

export async function listDashboardGuilds(container: Container, actor: DashboardActor) {
	const guilds = [...container.client.guilds.cache.values()].sort((left, right) => left.name.localeCompare(right.name));
	const visibleGuilds = [];

	for (const guild of guilds) {
		const access = await getDashboardGuildAccess(container, actor, guild.id);
		if (!access || (!access.result.allowed && !(await hasAnyDashboardPluginAccess(container, guild.id, access)))) continue;
		visibleGuilds.push(serializeDashboardGuild(access));
	}

	return visibleGuilds;
}

export function serializeDashboardGuild(access: DashboardGuildAccess) {
	return {
		id: access.guild.id,
		name: access.guild.name,
		iconUrl: access.guild.iconURL({ size: 128 }),
		bannerUrl: access.guild.bannerURL({ size: 1024 }),
		memberCount: access.guild.memberCount,
		ownerId: access.guild.ownerId,
		permissions: {
			manageGuild: access.hasManageGuild,
			canManageDashboard: access.result.allowed,
			matched: access.result.allowed ? access.result.matched : null
		}
	};
}

export async function serializeDashboardGuildDetail(container: Container, access: DashboardGuildAccess) {
	const botUser = container.client.user ? await container.client.user.fetch().catch(() => container.client.user) : null;
	const botMember = access.guild.members.me ?? (await access.guild.members.fetchMe().catch(() => null));
	const guild = {
		...serializeDashboardGuild(access),
		bot: botUser
			? {
					id: botUser.id,
					name: botUser.username,
					nickname: botMember?.nickname ?? null,
					displayName: botMember?.displayName ?? botUser.username,
					avatarUrl: botUser.displayAvatarURL({ size: 256 }),
					bannerUrl: botUser.bannerURL({ size: 1024 })
				}
			: null
	};

	if (!access.result.allowed) return guild;

	const prefix = await container.services.guildConfig!.config.getPrefix(access.guild.id);
	const configuredUserIds = new Set(await container.services.guildConfig!.pluginPermissions.listConfiguredUserIds(access.guild.id));

	return {
		...guild,
		settings: {
			prefix,
			defaultPrefix: DefaultPrefix,
			effectivePrefix: prefix ?? DefaultPrefix
		},
		channels: [...access.guild.channels.cache.values()].map(serializeChannel).sort(compareDashboardChannels),
		roles: [...access.guild.roles.cache.values()]
			.filter((role) => role.id !== access.guild.id)
			.map((role) => ({
				id: role.id,
				name: role.name,
				color: role.hexColor,
				position: role.position,
				iconUrl: role.iconURL({ size: 64 }),
				unicodeEmoji: role.unicodeEmoji ?? null
			}))
			.sort((left, right) => right.position - left.position),
		users: [...configuredUserIds]
			.map((userId) => serializeConfiguredUser(access.guild, userId))
			.sort((left, right) => left.label.localeCompare(right.label))
	};
}

export async function serializeDashboardPlugins(container: Container, guildId: string, access: DashboardGuildAccess) {
	const pluginStates = await container.services.guildConfig!.config.listPluginStates(guildId);
	const statuses = new Map(container.services.core!.listPluginStatuses().map((status) => [status.id, status]));

	const plugins = await Promise.all(
		container.plugins
			.listManifests()
			.filter(isDashboardServerPlugin)
			.map((manifest) =>
				serializeDashboardPlugin(
					container,
					guildId,
					manifest,
					statuses.get(manifest.id),
					pluginStates.find((state) => state.id === manifest.id),
					access
				)
			)
	);

	return plugins.filter(isDefined).sort((left, right) => left.name.localeCompare(right.name));
}

function isDashboardServerPlugin(manifest: JasperPluginManifest) {
	if (['core', 'guild-config', 'owner', 'sentry'].includes(manifest.id)) return false;
	return manifest.guildToggleable || manifest.dashboard?.configurable === true;
}

export async function serializeDashboardPlugin(
	container: Container,
	guildId: string,
	manifest: JasperPluginManifest,
	status: PluginLifecycleStatus | undefined,
	state: { enabled: boolean } | undefined,
	access: DashboardGuildAccess
) {
	const dashboard = manifest.dashboard;
	const pluginAccess = await getDashboardPluginAccess(container, guildId, manifest, access);
	if (!pluginAccess.canRead) return null;

	return {
		id: manifest.id,
		name: manifest.name,
		description: manifest.description,
		version: manifest.version,
		dependencies: manifest.dependencies ?? [],
		guildToggleable: manifest.guildToggleable,
		enabled: manifest.guildToggleable ? (state?.enabled ?? false) : true,
		status: status
			? {
					state: status.state,
					lastError: status.lastError,
					lastTransitionAt: status.lastTransitionAt
				}
			: null,
		dashboard: {
			configurable: dashboard?.configurable ?? manifest.guildToggleable,
			permissionGroups: pluginAccess.canConfigure ? await serializePluginPermissionGroups(container, guildId, manifest) : [],
			navLabel: dashboard?.navLabel ?? manifest.name,
			summary: dashboard?.summary ?? manifest.description
		},
		permissions: {
			canRead: pluginAccess.canRead,
			canConfigure: pluginAccess.canConfigure,
			canToggle: pluginAccess.canToggle,
			allowed: pluginAccess.allowedPermissionKeys
		}
	};
}

async function hasAnyDashboardPluginAccess(container: Container, guildId: string, access: DashboardGuildAccess) {
	const plugins = await Promise.all(
		container.plugins
			.listManifests()
			.filter(isDashboardServerPlugin)
			.map((manifest) => getDashboardPluginAccess(container, guildId, manifest, access))
	);

	return plugins.some((plugin) => plugin.canRead);
}

async function getDashboardPluginAccess(
	container: Container,
	guildId: string,
	manifest: JasperPluginManifest,
	access: DashboardGuildAccess
): Promise<DashboardPluginAccess> {
	const dashboard = manifest.dashboard;
	const [readResult, writeResult, allowedPermissionKeys] = await Promise.all([
		evaluateDashboardPolicy(container, guildId, access, dashboard?.readPolicy ?? dashboardAdminPolicy),
		evaluateDashboardPolicy(container, guildId, access, dashboard?.writePolicy ?? dashboardAdminPolicy),
		getAllowedPluginPermissionKeys(container, guildId, manifest, access)
	]);
	const configurable = dashboard?.configurable ?? manifest.guildToggleable;

	return {
		canRead: readResult.allowed || writeResult.allowed || allowedPermissionKeys.length > 0,
		canConfigure: Boolean(writeResult.allowed && configurable),
		canToggle: Boolean(writeResult.allowed && manifest.guildToggleable),
		allowedPermissionKeys
	};
}

async function getAllowedPluginPermissionKeys(container: Container, guildId: string, manifest: JasperPluginManifest, access: DashboardGuildAccess) {
	const permissions = (manifest.dashboard?.permissions ?? []).filter((permission) => permission.dashboardAccess === true);
	const results = await Promise.all(
		permissions.map(async (permission) => {
			const policy = await container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
				guildId,
				manifest.id,
				permission.key,
				permission.defaultPolicy
			);
			const result = await evaluateDashboardPolicy(container, guildId, access, policy);
			return result.allowed ? permission.key : null;
		})
	);

	return results.filter(isDefined);
}

function evaluateDashboardPolicy(container: Container, guildId: string, access: DashboardGuildAccess, policy: GuildAccessPolicy) {
	return container.services.guildConfig!.accessPolicy.canUseFeature({
		guildId,
		userId: access.member.id,
		memberRoleIds: access.memberRoleIds,
		hasManageGuild: access.hasManageGuild,
		policy
	});
}

async function serializePluginPermissionGroups(container: Container, guildId: string, manifest: JasperPluginManifest) {
	const permissions = manifest.dashboard?.permissions ?? [];
	return Promise.all(
		permissions.map(async (permission) => {
			const config = await container.services.guildConfig!.pluginPermissions.getDashboardPermission(guildId, manifest.id, permission.key);
			const actorScoped = hasActorPolicy(permission.defaultPolicy);
			const keepDefaultManageGuild =
				permission.defaultPolicy.allowManageGuild === true &&
				config.configured &&
				!config.allowManageGuild &&
				config.roles.length === 0 &&
				config.users.length === 0;

			return {
				key: permission.key,
				label: permission.label,
				description: permission.description ?? null,
				commandNames: permission.commandNames ?? [],
				configured: config.configured,
				scope: {
					roles: actorScoped,
					users: actorScoped,
					channels: true,
					manageGuild: actorScoped,
					unconfiguredChannels: hasChannelPolicy(permission.defaultPolicy)
				},
				roles: config.roles,
				users: config.users,
				channels: config.channels,
				allowManageGuild: config.configured
					? config.allowManageGuild || keepDefaultManageGuild
					: Boolean(permission.defaultPolicy.allowManageGuild),
				allowUnconfiguredChannels: config.configured
					? config.allowUnconfiguredChannels
					: Boolean(permission.defaultPolicy.allowUnconfiguredChannels)
			};
		})
	);
}

function hasActorPolicy(policy: GuildAccessPolicy) {
	return Boolean(
		policy.allowManageGuild || policy.roleBuckets?.length || policy.roleIds?.length || policy.userBuckets?.length || policy.userIds?.length
	);
}

function hasChannelPolicy(policy: GuildAccessPolicy) {
	return Boolean(policy.allowUnconfiguredChannels || policy.channelBuckets?.length || policy.channelIds?.length);
}

function isDefined<T>(value: T | null | undefined): value is T {
	return value !== null && value !== undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isSnowflake(value: unknown): value is string {
	return typeof value === 'string' && /^\d{1,20}$/.test(value);
}

export async function resolveDashboardUser(guild: Guild, userId: string) {
	const member = guild.members.cache.get(userId) ?? (await guild.members.fetch(userId).catch(() => null));
	const user = member?.user ?? guild.client.users.cache.get(userId) ?? (await guild.client.users.fetch(userId).catch(() => null));
	if (!member && !user) return null;

	return {
		id: userId,
		label: member?.displayName ?? user?.username ?? userId,
		avatarUrl: user?.displayAvatarURL({ size: 64 }) ?? null
	};
}

function serializeChannel(channel: GuildBasedChannel) {
	return {
		id: channel.id,
		name: channel.name,
		type: channel.type,
		parentId: 'parentId' in channel ? channel.parentId : null,
		position: 'rawPosition' in channel && typeof channel.rawPosition === 'number' ? channel.rawPosition : 0,
		selectable: isConfigurableChannel(channel.type)
	};
}

function compareDashboardChannels(left: ReturnType<typeof serializeChannel>, right: ReturnType<typeof serializeChannel>) {
	if (left.position !== right.position) return left.position - right.position;
	if (left.type !== right.type) return left.type - right.type;
	return left.name.localeCompare(right.name);
}

function serializeConfiguredUser(guild: Guild, userId: string) {
	const member = guild.members.cache.get(userId);
	const user = member?.user ?? guild.client.users.cache.get(userId);

	return {
		id: userId,
		label: member?.displayName ?? user?.username ?? userId,
		avatarUrl: user?.displayAvatarURL({ size: 64 }) ?? null
	};
}

function isConfigurableChannel(type: ChannelType) {
	return [
		ChannelType.GuildAnnouncement,
		ChannelType.GuildForum,
		ChannelType.GuildMedia,
		ChannelType.GuildStageVoice,
		ChannelType.GuildText,
		ChannelType.GuildVoice
	].includes(type);
}

function getBearerToken(value: string | string[] | undefined) {
	const header = getHeaderValue(value);
	const match = header?.match(/^Bearer\s+(.+)$/i);
	return match?.[1]?.trim() || null;
}

function getHeaderValue(value: string | string[] | undefined) {
	return Array.isArray(value) ? value[0] : value;
}
