import { and, eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import type { GuildAccessPolicy } from './GuildAccessPolicyService';
import { guildPluginPermissionSettings, guilds, type GuildPluginPermissionConfig } from '../database/schema';

export interface NormalizedPluginPermissionConfig {
	roles: string[];
	users: string[];
	channels: string[];
	allowManageGuild: boolean;
	allowUnconfiguredChannels: boolean;
}

export interface DashboardPluginPermissionConfig extends NormalizedPluginPermissionConfig {
	configured: boolean;
}

export type PluginPermissionConfigInput = Partial<NormalizedPluginPermissionConfig>;

export class GuildPluginPermissionSettingsService {
	public constructor(private readonly database: JasperDatabase) {}

	public async getOrCreateSettings(guildId: string, pluginId: string) {
		const existing = await this.getSettings(guildId, pluginId);
		if (existing[0]) return existing[0];

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildPluginPermissionSettings).values({ guildId, pluginId }).onConflictDoNothing().returning();
		return (
			created[0] ??
			(
				await this.database
					.select()
					.from(guildPluginPermissionSettings)
					.where(and(eq(guildPluginPermissionSettings.guildId, guildId), eq(guildPluginPermissionSettings.pluginId, pluginId)))
					.limit(1)
			)[0]
		);
	}

	public async getPermissions(guildId: string, pluginId: string) {
		const settings = await this.getSettings(guildId, pluginId);
		return normalizePermissions(settings[0]?.permissions);
	}

	public async getDashboardPermission(guildId: string, pluginId: string, permissionKey: string): Promise<DashboardPluginPermissionConfig> {
		const settings = await this.getSettings(guildId, pluginId);
		const permissions = isPermissionRecord(settings[0]?.permissions) ? settings[0].permissions : {};
		return {
			...normalizePermissionConfig(permissions[permissionKey]),
			configured: hasOwn(permissions, permissionKey)
		};
	}

	public async listConfiguredUserIds(guildId: string) {
		const rows = await this.database
			.select({ permissions: guildPluginPermissionSettings.permissions })
			.from(guildPluginPermissionSettings)
			.where(eq(guildPluginPermissionSettings.guildId, guildId));
		const userIds = new Set<string>();

		for (const row of rows) {
			for (const permission of Object.values(normalizePermissions(row.permissions))) {
				for (const userId of permission.users) userIds.add(userId);
			}
		}

		return [...userIds];
	}

	public async setPermission(guildId: string, pluginId: string, permissionKey: string, config: PluginPermissionConfigInput) {
		const settings = await this.getOrCreateSettings(guildId, pluginId);
		const permissions = isPermissionRecord(settings.permissions) ? { ...settings.permissions } : {};
		permissions[permissionKey] = normalizePermissionConfig(config);

		await this.database
			.update(guildPluginPermissionSettings)
			.set({ permissions, updatedAt: new Date() })
			.where(and(eq(guildPluginPermissionSettings.guildId, guildId), eq(guildPluginPermissionSettings.pluginId, pluginId)));

		return permissions[permissionKey];
	}

	public async setPermissions(guildId: string, pluginId: string, configs: Record<string, PluginPermissionConfigInput>) {
		const settings = await this.getOrCreateSettings(guildId, pluginId);
		const permissions = isPermissionRecord(settings.permissions) ? { ...settings.permissions } : {};

		for (const [permissionKey, config] of Object.entries(configs)) {
			permissions[permissionKey] = normalizePermissionConfig(config);
		}

		await this.database
			.update(guildPluginPermissionSettings)
			.set({ permissions, updatedAt: new Date() })
			.where(and(eq(guildPluginPermissionSettings.guildId, guildId), eq(guildPluginPermissionSettings.pluginId, pluginId)));

		return normalizePermissions(permissions);
	}

	public async getEffectivePolicy(
		guildId: string,
		pluginId: string,
		permissionKey: string,
		fallbackPolicy: GuildAccessPolicy
	): Promise<GuildAccessPolicy> {
		const settings = await this.getSettings(guildId, pluginId);
		const permissions = isPermissionRecord(settings[0]?.permissions) ? settings[0].permissions : {};
		if (!hasOwn(permissions, permissionKey)) return fallbackPolicy;

		const configured = normalizePermissionConfig(permissions[permissionKey]);
		return {
			roleIds: configured.roles,
			userIds: configured.users,
			channelIds: configured.channels,
			allowManageGuild: configured.allowManageGuild || shouldKeepDefaultManageGuildAccess(configured, fallbackPolicy),
			allowUnconfiguredChannels: configured.allowUnconfiguredChannels
		};
	}

	private async getSettings(guildId: string, pluginId: string) {
		return this.database
			.select()
			.from(guildPluginPermissionSettings)
			.where(and(eq(guildPluginPermissionSettings.guildId, guildId), eq(guildPluginPermissionSettings.pluginId, pluginId)))
			.limit(1);
	}
}

function normalizePermissions(value: unknown): Record<string, NormalizedPluginPermissionConfig> {
	if (!isPermissionRecord(value)) return {};
	return Object.fromEntries(Object.entries(value).map(([key, config]) => [key, normalizePermissionConfig(config)]));
}

function normalizePermissionConfig(value: unknown): NormalizedPluginPermissionConfig {
	const config = isRecord(value) ? value : {};
	return {
		roles: normalizeSnowflakes(config.roles),
		users: normalizeSnowflakes(config.users),
		channels: normalizeSnowflakes(config.channels),
		allowManageGuild: config.allowManageGuild === true,
		allowUnconfiguredChannels: config.allowUnconfiguredChannels === true
	};
}

function normalizeSnowflakes(value: unknown) {
	return Array.isArray(value) ? [...new Set(value.filter(isSnowflake))] : [];
}

function shouldKeepDefaultManageGuildAccess(config: NormalizedPluginPermissionConfig, fallbackPolicy: GuildAccessPolicy) {
	return fallbackPolicy.allowManageGuild === true && !config.allowManageGuild && config.roles.length === 0 && config.users.length === 0;
}

function isPermissionRecord(value: unknown): value is Record<string, GuildPluginPermissionConfig> {
	return isRecord(value) && Object.values(value).every((entry) => isRecord(entry));
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSnowflake(value: unknown): value is string {
	return typeof value === 'string' && /^\d{1,20}$/.test(value);
}

function hasOwn(value: Record<string, unknown>, key: string) {
	return Object.prototype.hasOwnProperty.call(value, key);
}
