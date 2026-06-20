import { channelBucketKeys, type ChannelBucketKey, type GuildChannelSettingsService } from './GuildChannelSettingsService';
import { roleBucketKeys, type GuildRoleSettingsService, type RoleBucketKey } from './GuildRoleSettingsService';
import { userBucketKeys, type GuildUserSettingsService, type UserBucketKey } from './GuildUserSettingsService';

export interface GuildAccessPolicy {
	channelBuckets?: readonly ChannelBucketKey[];
	channelIds?: readonly string[];
	roleBuckets?: readonly RoleBucketKey[];
	roleIds?: readonly string[];
	userBuckets?: readonly UserBucketKey[];
	userIds?: readonly string[];
	allowManageGuild?: boolean;
	allowUnconfiguredChannels?: boolean;
}

export interface GuildAccessPolicyEvaluation {
	guildId: string | null;
	userId?: string | null;
	memberRoleIds?: Iterable<string> | null;
	channelId?: string | null;
	parentChannelId?: string | null;
	hasManageGuild?: boolean;
	policy: GuildAccessPolicy;
}

export type GuildAccessPolicyDenyReason = 'guild-required' | 'actor-denied' | 'channel-required' | 'channel-denied';

export type GuildAccessPolicyResult =
	| {
			allowed: true;
			matched: {
				manageGuild?: boolean;
				roleId?: string;
				roleBucket?: RoleBucketKey;
				userId?: string;
				userBucket?: UserBucketKey;
				configuredChannelId?: string;
				channelBucket?: ChannelBucketKey;
				channelId?: string;
			};
	  }
	| { allowed: false; reason: GuildAccessPolicyDenyReason };

export class GuildAccessPolicyService {
	public constructor(
		private readonly services: {
			channels: GuildChannelSettingsService;
			roles: GuildRoleSettingsService;
			users: GuildUserSettingsService;
		}
	) {}

	public async canUseFeature(input: GuildAccessPolicyEvaluation): Promise<GuildAccessPolicyResult> {
		if (!input.guildId) return { allowed: false, reason: 'guild-required' };

		const actorAccess = await this.checkActorAccess(input.guildId, input);
		if (!actorAccess.allowed) return actorAccess;

		const channelAccess = await this.checkChannelAccess(input.guildId, input);
		if (!channelAccess.allowed) return channelAccess;

		return {
			allowed: true,
			matched: {
				...actorAccess.matched,
				...channelAccess.matched
			}
		};
	}

	private async checkActorAccess(guildId: string, input: GuildAccessPolicyEvaluation): Promise<GuildAccessPolicyResult> {
		const roleBuckets = filterRoleBuckets(input.policy.roleBuckets);
		const userBuckets = filterUserBuckets(input.policy.userBuckets);
		const roleIds = filterIds(input.policy.roleIds);
		const userIds = filterIds(input.policy.userIds);

		if (roleBuckets.length === 0 && userBuckets.length === 0 && roleIds.length === 0 && userIds.length === 0 && !input.policy.allowManageGuild)
			return { allowed: true, matched: {} };
		if (input.policy.allowManageGuild && input.hasManageGuild) return { allowed: true, matched: { manageGuild: true } };

		if (input.userId && userIds.includes(input.userId)) return { allowed: true, matched: { userId: input.userId } };

		if (input.userId && userBuckets.length > 0) {
			const userBucketsByKey = await this.services.users.getAllBuckets(guildId);
			for (const bucket of userBuckets) {
				if (userBucketsByKey[bucket].includes(input.userId)) return { allowed: true, matched: { userBucket: bucket } };
			}
		}

		const memberRoleIds = new Set(input.memberRoleIds ?? []);
		for (const roleId of roleIds) {
			if (memberRoleIds.has(roleId)) return { allowed: true, matched: { roleId } };
		}

		if (memberRoleIds.size > 0 && roleBuckets.length > 0) {
			const roleBucketsByKey = await this.services.roles.getAllBuckets(guildId);
			for (const bucket of roleBuckets) {
				if (roleBucketsByKey[bucket].some((roleId) => memberRoleIds.has(roleId))) return { allowed: true, matched: { roleBucket: bucket } };
			}
		}

		return { allowed: false, reason: 'actor-denied' };
	}

	private async checkChannelAccess(guildId: string, input: GuildAccessPolicyEvaluation): Promise<GuildAccessPolicyResult> {
		const channelBuckets = filterChannelBuckets(input.policy.channelBuckets);
		const configuredChannelIds = filterIds(input.policy.channelIds);
		if (channelBuckets.length === 0 && configuredChannelIds.length === 0) return { allowed: true, matched: {} };
		if (!input.channelId) return { allowed: false, reason: 'channel-required' };

		const channelIds = new Set([input.channelId]);
		if (input.parentChannelId) channelIds.add(input.parentChannelId);
		for (const channelId of channelIds) {
			if (configuredChannelIds.includes(channelId)) return { allowed: true, matched: { configuredChannelId: channelId, channelId } };
		}

		const configuredChannels = new Set<string>(configuredChannelIds);
		const channelBucketsByKey = channelBuckets.length > 0 ? await this.services.channels.getAllBuckets(guildId) : null;
		for (const bucket of channelBuckets) {
			for (const channelId of channelBucketsByKey![bucket]) configuredChannels.add(channelId);
			for (const channelId of channelIds) {
				if (channelBucketsByKey![bucket].includes(channelId)) return { allowed: true, matched: { channelBucket: bucket, channelId } };
			}
		}

		if (configuredChannels.size === 0 && input.policy.allowUnconfiguredChannels) return { allowed: true, matched: {} };
		return { allowed: false, reason: 'channel-denied' };
	}
}

function filterChannelBuckets(values: readonly ChannelBucketKey[] | undefined): ChannelBucketKey[] {
	return Array.isArray(values) ? values.filter((value): value is ChannelBucketKey => channelBucketKeys.includes(value as ChannelBucketKey)) : [];
}

function filterRoleBuckets(values: readonly RoleBucketKey[] | undefined): RoleBucketKey[] {
	return Array.isArray(values) ? values.filter((value): value is RoleBucketKey => roleBucketKeys.includes(value as RoleBucketKey)) : [];
}

function filterUserBuckets(values: readonly UserBucketKey[] | undefined): UserBucketKey[] {
	return Array.isArray(values) ? values.filter((value): value is UserBucketKey => userBucketKeys.includes(value as UserBucketKey)) : [];
}

function filterIds(values: readonly string[] | undefined): string[] {
	return Array.isArray(values) ? [...new Set(values.filter((value) => /^\d{1,20}$/.test(value)))] : [];
}
