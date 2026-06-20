import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, isRecord, requireDashboardGuildAccess, serializeDashboardPlugin } from '../../../../../lib/dashboardApi';
import type { PluginPermissionConfigInput } from '../../../../../../guild-config/services/GuildPluginPermissionSettingsService';
import type { GuildAccessPolicy } from '../../../../../../guild-config/services/GuildAccessPolicyService';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardGuildAccess(this.container, actor, request.params.guildId, response);
		if (!access) return;

		const body = await request.readBodyJson();
		if (!isRecord(body)) {
			response.badRequest({ error: 'Expected JSON body.' });
			return;
		}

		const hasEnabled = hasOwn(body, 'enabled');
		if (hasEnabled && typeof body.enabled !== 'boolean') {
			response.badRequest({ error: 'Expected enabled to be a boolean.' });
			return;
		}

		const manifest = this.container.plugins.get(request.params.pluginId)?.manifest;
		if (!manifest) {
			response.notFound({ error: 'Plugin was not found.' });
			return;
		}

		const permissions = parsePermissionConfigs(
			body.permissionGroups,
			new Map(manifest.dashboard?.permissions?.map((permission) => [permission.key, permission.defaultPolicy]) ?? [])
		);
		if (permissions.error) {
			response.badRequest({ error: permissions.error });
			return;
		}

		if (!hasEnabled && !permissions.configs) {
			response.badRequest({ error: 'Expected enabled or permissionGroups to update.' });
			return;
		}

		try {
			let state = null;
			if (hasEnabled) {
				state = await this.container.services.guildConfig!.config.setPluginEnabled(
					request.params.guildId,
					request.params.pluginId,
					body.enabled as boolean
				);
			}

			if (permissions.configs) {
				await this.container.services.guildConfig!.pluginPermissions.setPermissions(
					request.params.guildId,
					request.params.pluginId,
					permissions.configs
				);
			}

			state ??=
				(await this.container.services.guildConfig!.config.listPluginStates(request.params.guildId)).find(
					(entry) => entry.id === request.params.pluginId
				) ?? null;
			const status = this.container.services.core!.listPluginStatuses().find((entry) => entry.id === request.params.pluginId);

			void this.container.services.core?.audit.record({
				guildId: request.params.guildId,
				actorId: actor.userId,
				action: 'dashboard.plugin.update',
				targetType: 'plugin',
				targetId: request.params.pluginId,
				metadata: {
					...(hasEnabled ? { enabled: body.enabled } : {}),
					...(permissions.configs ? { permissionGroups: Object.keys(permissions.configs) } : {})
				}
			});

			response.json({
				plugin: await serializeDashboardPlugin(this.container, request.params.guildId, manifest, status, state ?? undefined, access)
			});
		} catch (error) {
			response.badRequest({ error: error instanceof Error ? error.message : 'Unable to update plugin state.' });
		}
	}
}

function parsePermissionConfigs(value: unknown, allowedPermissions: Map<string, GuildAccessPolicy>) {
	if (value === undefined) return { configs: null, error: null } as const;
	if (!isRecord(value)) return { configs: null, error: 'Expected permissionGroups to be an object.' } as const;

	const configs: Record<string, PluginPermissionConfigInput> = {};
	for (const [key, config] of Object.entries(value)) {
		const defaultPolicy = allowedPermissions.get(key);
		if (!defaultPolicy) return { configs: null, error: `Unknown permission group '${key}'.` } as const;
		if (!isRecord(config)) return { configs: null, error: `Expected permission group '${key}' to be an object.` } as const;

		const parsed = parsePermissionConfig(config, key, defaultPolicy);
		if (parsed.error || !parsed.config) return { configs: null, error: parsed.error ?? `Invalid permission group '${key}'.` } as const;
		configs[key] = parsed.config;
	}

	return { configs, error: null } as const;
}

function parsePermissionConfig(value: Record<string, unknown>, key: string, defaultPolicy: GuildAccessPolicy) {
	const roles = parseSnowflakeArray(value.roles, `${key}.roles`);
	if (roles.error) return { config: null, error: roles.error } as const;
	const users = parseSnowflakeArray(value.users, `${key}.users`);
	if (users.error) return { config: null, error: users.error } as const;
	const channels = parseSnowflakeArray(value.channels, `${key}.channels`);
	if (channels.error) return { config: null, error: channels.error } as const;

	if (value.allowManageGuild !== undefined && typeof value.allowManageGuild !== 'boolean') {
		return { config: null, error: `Expected ${key}.allowManageGuild to be a boolean.` } as const;
	}
	if (value.allowUnconfiguredChannels !== undefined && typeof value.allowUnconfiguredChannels !== 'boolean') {
		return { config: null, error: `Expected ${key}.allowUnconfiguredChannels to be a boolean.` } as const;
	}
	if (requiresActorGrant(defaultPolicy) && value.allowManageGuild !== true && roles.values.length === 0 && users.values.length === 0) {
		return { config: null, error: `Permission group '${key}' needs at least one role, user, or Manage Server access.` } as const;
	}

	return {
		config: {
			roles: roles.values,
			users: users.values,
			channels: channels.values,
			allowManageGuild: value.allowManageGuild === true,
			allowUnconfiguredChannels: value.allowUnconfiguredChannels === true
		},
		error: null
	} as const;
}

function parseSnowflakeArray(value: unknown, label: string): { values: string[]; error: string | null } {
	if (value === undefined) return { values: [], error: null } as const;
	if (!Array.isArray(value) || !value.every((entry) => typeof entry === 'string' && /^\d{1,20}$/.test(entry))) {
		return { values: [], error: `Expected ${label} to be an array of ids.` };
	}

	return { values: [...new Set(value)], error: null };
}

function requiresActorGrant(policy: GuildAccessPolicy) {
	return Boolean(
		policy.allowManageGuild || policy.roleBuckets?.length || policy.roleIds?.length || policy.userBuckets?.length || policy.userIds?.length
	);
}

function hasOwn(value: Record<string, unknown>, key: string) {
	return Object.prototype.hasOwnProperty.call(value, key);
}
