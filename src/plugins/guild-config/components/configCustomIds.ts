import { channelBucketKeys, type ChannelBucketKey } from '../services/GuildChannelSettingsService';
import { roleBucketKeys, type RoleBucketKey } from '../services/GuildRoleSettingsService';
import { userBucketKeys, type UserBucketKey } from '../services/GuildUserSettingsService';

const prefix = 'jcfg';

export type ConfigCustomId =
	| { scope: 'section'; ownerId: string }
	| { scope: 'plugins'; action: 'toggle'; ownerId: string }
	| { scope: 'channels'; action: 'bucket'; ownerId: string }
	| { scope: 'channels'; action: 'add' | 'remove'; ownerId: string; bucket: ChannelBucketKey }
	| { scope: 'roles'; action: 'bucket'; ownerId: string }
	| { scope: 'roles'; action: 'add' | 'remove'; ownerId: string; bucket: RoleBucketKey }
	| { scope: 'users'; action: 'bucket'; ownerId: string }
	| { scope: 'users'; action: 'add' | 'remove'; ownerId: string; bucket: UserBucketKey };

export const configCustomIds = {
	section: (ownerId: string) => `${prefix}:section:${ownerId}`,
	pluginToggle: (ownerId: string) => `${prefix}:plugins:toggle:${ownerId}`,
	channelBucket: (ownerId: string) => `${prefix}:channels:bucket:${ownerId}`,
	channelAdd: (ownerId: string, bucket: ChannelBucketKey) => `${prefix}:channels:add:${ownerId}:${bucket}`,
	channelRemove: (ownerId: string, bucket: ChannelBucketKey) => `${prefix}:channels:remove:${ownerId}:${bucket}`,
	roleBucket: (ownerId: string) => `${prefix}:roles:bucket:${ownerId}`,
	roleAdd: (ownerId: string, bucket: RoleBucketKey) => `${prefix}:roles:add:${ownerId}:${bucket}`,
	roleRemove: (ownerId: string, bucket: RoleBucketKey) => `${prefix}:roles:remove:${ownerId}:${bucket}`,
	userBucket: (ownerId: string) => `${prefix}:users:bucket:${ownerId}`,
	userAdd: (ownerId: string, bucket: UserBucketKey) => `${prefix}:users:add:${ownerId}:${bucket}`,
	userRemove: (ownerId: string, bucket: UserBucketKey) => `${prefix}:users:remove:${ownerId}:${bucket}`
};

export function parseConfigCustomId(customId: string): ConfigCustomId | null {
	const [namespace, scope, action, ownerId, bucket] = customId.split(':');
	if (namespace !== prefix) return null;

	if (scope === 'section' && action) return { scope, ownerId: action };
	if (scope === 'plugins' && action === 'toggle' && ownerId) return { scope, action, ownerId };
	if (scope === 'channels' && action === 'bucket' && ownerId) return { scope, action, ownerId };
	if (scope === 'channels' && (action === 'add' || action === 'remove') && ownerId && isChannelBucketKey(bucket)) {
		return { scope, action, ownerId, bucket };
	}
	if (scope === 'roles' && action === 'bucket' && ownerId) return { scope, action, ownerId };
	if (scope === 'roles' && (action === 'add' || action === 'remove') && ownerId && isRoleBucketKey(bucket)) {
		return { scope, action, ownerId, bucket };
	}
	if (scope === 'users' && action === 'bucket' && ownerId) return { scope, action, ownerId };
	if (scope === 'users' && (action === 'add' || action === 'remove') && ownerId && isUserBucketKey(bucket)) {
		return { scope, action, ownerId, bucket };
	}

	return null;
}

function isChannelBucketKey(value: string | undefined): value is ChannelBucketKey {
	return typeof value === 'string' && channelBucketKeys.includes(value as ChannelBucketKey);
}

function isRoleBucketKey(value: string | undefined): value is RoleBucketKey {
	return typeof value === 'string' && roleBucketKeys.includes(value as RoleBucketKey);
}

function isUserBucketKey(value: string | undefined): value is UserBucketKey {
	return typeof value === 'string' && userBucketKeys.includes(value as UserBucketKey);
}
